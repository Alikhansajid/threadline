"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getOrgContext } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { orderScope } from "@/lib/order-scope";
import { managesOffice } from "@/lib/team-access";
import { staffAuthority } from "@/lib/team-store";
import { canReview, operationsReady } from "@/lib/operations";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { logProductionProgress } from "./progress";

const id = z.string().trim().min(1).max(128);
const flag = z.literal("on").optional().transform(Boolean);
const command = z.discriminatedUnion("op", [
  z.object({ op: z.literal("floor"), order: id, employee: id, showBuyer: flag, showPo: flag, remove: flag }),
  z.object({ op: z.literal("assign"), order: id, employee: id.or(z.literal("")), previous: id.or(z.literal("")) }),
  z.object({ op: z.literal("report"), order: id, stage: z.string().trim().min(1).max(100), reported: z.iso.date(), source: z.enum(["EMAIL","PHONE","VISIT","MESSAGE"]),
    units: z.string().trim().min(1).transform(Number).pipe(z.number().int().nonnegative()), notes: z.string().trim().max(500) }),
  z.object({ op: z.literal("purchase"), req: id, decision: z.enum(["approve","return","submit","issue"]),
    version: z.iso.datetime(), note: z.string().trim().max(500).optional() }),
  z.object({ op: z.literal("receipt"), req: id, item: id, quantity: z.coerce.number().positive(), version: z.iso.datetime() }),
]);

class Denied extends Error {}
function check(condition: unknown, reason = "Access denied or record changed. Refresh and try again."): asserts condition {
  if (!condition) throw new Denied(reason);
}

type State = { error?: string; success?: string };
export async function operate(_state: State, form: FormData): Promise<State> {
  const parsed = command.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Check the required fields and quantities." };
  const data = parsed.data;
  const ctx = await getOrgContext();
  const organizationId = ctx.organization.id;
  const userId = ctx.userId;
  if (!ctx.teamsEnabled || form.get("office") !== organizationId || !await operationsReady())
    return { error: "Operations unavailable. Refresh the workspace." };
  if (!(await getSubscriptionAccess(organizationId, ctx.subscription)).canAccess)
    return { error: "An active subscription is required." };

  try {
    await prisma.$transaction(async tx => {
      const actor = await staffAuthority(tx, organizationId, userId);
      check(actor);
      const management = managesOffice(actor);
      const scope = orderScope({ ...actor, organization: { id: organizationId } });
      let entityType = "ExternalOrder";
      let entityId = "order" in data ? data.order : data.req;
      if (data.op === "floor") {
        check(management);
        check(await tx.order.findFirst({ where: { id: data.order, ...scope }, select: { id: true } }));
        const key = { orderId: data.order, userId: data.employee };
        if (data.remove) {
          await tx.floorAssignment.deleteMany({ where: { ...key, organizationId } });
        } else {
          check(await tx.orgMembership.findFirst({ where: { organizationId, userId: data.employee,
            role: "PRODUCTION_DEPARTMENT", deletedAt: null, user: { deletedAt: null } } }));
          const flags = { showBuyer: data.showBuyer, showPo: data.showPo };
          await tx.floorAssignment.upsert({ where: { orderId_userId: key },
            create: { ...key, organizationId, ...flags }, update: flags });
        }
        entityType = "Order";
      } else if (data.op === "assign" || data.op === "report") {
        const key = { externalOrderId: data.order, organizationId };
        const order = await tx.externalOrder.findFirst({ where: { id: data.order, organizationId,
          externalFactory: { organizationId } }, include: { reporter: true } });
        check(order);
        if (data.op === "assign") {
          check(management && (order.reporter?.userId ?? "") === data.previous);
          if (data.employee) {
            check(await staffAuthority(tx, organizationId, data.employee));
            await tx.supplierReporter.upsert({ where: { externalOrderId: data.order },
              create: { ...key, userId: data.employee }, update: { userId: data.employee } });
          } else await tx.supplierReporter.deleteMany({ where: key });
        } else {
          check(management || order.reporter?.userId === userId);
          const now = new Date();
          check(new Date(data.reported) <= now && ["PENDING","IN_PRODUCTION"].includes(order.status) && data.units <= order.totalQty,
            "Check order status and reported quantity.");
          await tx.externalOrderTracking.create({ data: { externalOrderId: order.id, source: data.source, loggedAt: new Date(data.reported),
            stageName: data.stage, unitsCompleted: data.units, notes: data.notes || null } });
          if (order.status === "PENDING") await tx.externalOrder.update({
            where: { id: order.id, organizationId }, data: { status: "IN_PRODUCTION" },
          });
        }
      } else {
        entityType = "MaterialRequisition";
        entityId = data.req;
        const req = await tx.materialRequisition.findFirst({
          where: { id: data.req, organizationId, updatedAt: new Date(data.version),
            OR: [{ order: scope }, ...(management ? [{ orderId: null }] : [])] },
          include: { items: true },
        });
        check(req && req.items.length && req.items.every(i => i.requiredQty > 0 && Number.isFinite(i.requiredQty)));
        const where = { id: req.id, organizationId, status: req.status, updatedAt: req.updatedAt };
        if (data.op === "purchase") {
          if (data.decision === "submit") {
            check(req.status === "DRAFT" && (management || req.requestedByUserId === userId));
            await tx.materialRequisition.update({ where, data: { status: "SUBMITTED_TO_PURCHASE", requestedByUserId: userId } });
          } else if (data.decision === "issue") {
            check(req.status === "APPROVED" && (management || canReview(actor, req)));
            for (const item of req.items) await tx.requisitionItem.update({
              where: { id: item.id, requisitionId: req.id }, data: { orderedQty: item.requiredQty },
            });
            await tx.materialRequisition.update({ where, data: { status: "PO_ISSUED" } });
          } else {
            check(req.status === "SUBMITTED_TO_PURCHASE" && canReview(actor, req));
            check(data.decision !== "return" || data.note, "Give a reason for returning this request.");
            await tx.materialRequisition.update({ where, data: data.decision === "approve"
              ? { status: "APPROVED" } : { status: "DRAFT", notes: data.note } });
          }
        } else {
          check(["PO_ISSUED","PARTIALLY_RECEIVED"].includes(req.status));
          check(management || req.requestedByUserId === userId || canReview(actor, req));
          const item = req.items.find(i => i.id === data.item);
          check(item && data.quantity > item.receivedQty && data.quantity <= (item.orderedQty || item.requiredQty),
            "Enter the new cumulative total up to the ordered quantity.");
          await tx.requisitionItem.update({ where: { id: item.id, requisitionId: req.id }, data: { receivedQty: data.quantity } });
          const done = req.items.every(i => (i.id === item.id ? data.quantity : i.receivedQty) >= (i.orderedQty || i.requiredQty));
          await tx.materialRequisition.update({ where, data: { status: done ? "FULFILLED" : "PARTIALLY_RECEIVED" } });
        }
      }
      await tx.auditLog.create({ data: { organizationId, userId, entityType, entityId, module: "OPERATIONS",
        action: (data.op === "purchase" ? data.decision : data.op).toUpperCase(), newState: data } });
    }, { isolationLevel: "Serializable" });
  } catch (e) {
    return { error: e instanceof Denied ? e.message : "Change not saved. Refresh and try again." };
  }
  revalidatePath("/dashboard", "layout");
  revalidatePath("/production");
  return { success: "Saved." };
}

export async function recordOutput(_state: State, form: FormData): Promise<State> {
  const result = await logProductionProgress({ orderLineItemId: String(form.get("line")),
    orderStageId: String(form.get("stage")), quantity: Number(form.get("quantity")) });
  return result.error ? { error: result.error } : { success: "Output recorded." };
}
