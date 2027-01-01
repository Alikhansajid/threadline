"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { pendingGate } from "@/lib/operations";
import { getOrgContext } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { managesOffice } from "@/lib/team-access";
import { staffAuthority } from "@/lib/team-store";
import { balance, shipmentsReady } from "@/lib/shipments";

const id = z.string().trim().min(1).max(128);
const base = { order: id, revision: z.coerce.number().int().nonnegative() };
const input = z.discriminatedUnion("op", [
  z.object({ ...base, op: z.literal("setup"), packing: id, inspector: id, coordinator: id }),
  z.object({ ...base, op: z.literal("inspect"), decision: z.enum(["PASSED","HOLD"]), finding: z.string().trim().min(1).max(500) }),
  z.object({ ...base, op: z.literal("documents"), reference: id }),
  z.object({ ...base, op: z.literal("release") }),
  z.object({ ...base, op: z.literal("cancel") }),
  z.object({ ...base, op: z.literal("dispatch"), reference: id, pieces: z.coerce.number().int().positive(), shippedOn: z.iso.date() }),
]);

class Refused extends Error {}
function check(ok: unknown, message = "Access denied or shipment changed. Refresh the page."): asserts ok {
  if (!ok) throw new Refused(message);
}

export async function shippingAction(_state: { error?: string; success?: string }, form: FormData) {
  const result = input.safeParse(Object.fromEntries(form));
  if (!result.success) return { error: "Check the required shipment details." };
  const data = result.data;
  const ctx = await getOrgContext();
  const organizationId = ctx.organization.id;
  const userId = ctx.userId;
  if (!ctx.teamsEnabled || form.get("office") !== organizationId || !await shipmentsReady() ||
      !(await getSubscriptionAccess(organizationId, ctx.subscription)).canAccess) return { error: "Shipping unavailable." };

  try {
    await prisma.$transaction(async tx => {
      const actor = await staffAuthority(tx, organizationId, userId);
      check(actor);
      const management = managesOffice(actor);
      const orderId = data.order;
      const order = await tx.order.findFirst({
        where: { id: orderId, organizationId, deletedAt: null, orderStatus: { not: "COMPLETED" } },
        select: { lineItems: { where: { deletedAt: null, organizationId }, select: { totalQty: true } },
          orderStatus: true, updatedAt: true, shipment: { include: { dispatches: true, packing: true } } },
      });
      check(order);
      const plan = order.shipment;
      check((plan?.revision ?? 0) === data.revision);
      const where = { orderId, organizationId, revision: data.revision };
      const revision = { increment: 1 };
      const ordered = order.lineItems.reduce((sum, l) => sum + l.totalQty, 0);
      if (data.op === "setup") {
        check(management);
        check(await staffAuthority(tx, organizationId, data.inspector));
        check(await staffAuthority(tx, organizationId, data.coordinator));
        const packing = await tx.packingList.findFirst({ where: { organizationId, orderId, id: data.packing,
          status: "FINALISED", isValidated: true, totalPcsPacked: ordered } });
        check(packing && ordered > 0, "Finalise a matching packing list first.");
        const people = { inspectorId: data.inspector, coordinatorId: data.coordinator };
        if (plan) {
          check(plan.packingListId === data.packing);
          await tx.shipmentPlan.update({ where, data: { ...people, revision, state: "PENDING", finding: null, documentRef: null } });
        } else {
          await tx.order.update({ where: { id: orderId, organizationId, updatedAt: order.updatedAt }, data: { updatedAt: new Date() } });
          await tx.packingList.update({ where: { id: packing.id, organizationId, updatedAt: packing.updatedAt }, data: { updatedAt: new Date() } });
          await tx.shipmentPlan.create({ data: { orderId, organizationId, packingListId: packing.id, ...people } });
        }
      } else {
        check(plan);
        const qa = plan.inspectorId === userId;
        const shipping = plan.coordinatorId === userId;
        if (data.op === "cancel") {
          check(management && !plan.dispatches.length && plan.state !== "HOLD");
          await tx.shipmentPlan.delete({ where });
        } else if (data.op === "inspect") {
          check(qa || (management && data.decision === "HOLD"));
          await tx.shipmentPlan.update({ where, data: { state: data.decision, finding: data.finding, revision } });
        } else if (data.op === "documents") {
          check(shipping);
          const packages = await tx.exportDocumentPackage.findMany({ where: { organizationId, orderId,
            packingListId: plan.packingListId }, select: { packageNumber: true } });
          check(!packages.length || packages.some(p => p.packageNumber === data.reference),
            "Select the export package for this packing list.");
          await tx.shipmentPlan.update({ where, data: { documentRef: data.reference, revision,
            state: plan.state === "RELEASED" ? "PASSED" : plan.state } });
        } else {
          check(!await tx.sampleRequest.findFirst({ where: { ...pendingGate, organizationId, orderId } }),
            "Release required production samples before shipping.");
          check(order.orderStatus !== "ON_HOLD" && plan.documentRef && plan.packing.orderId === orderId &&
            plan.packing.isValidated && plan.packing.status === "FINALISED" && plan.packing.totalPcsPacked === ordered,
            "Check the order hold, documents and packing totals.");
          const existingPackages = await tx.exportDocumentPackage.findMany({
            where: { organizationId, orderId, packingListId: plan.packingListId }, select: { packageNumber: true },
          });
          check(!existingPackages.length || existingPackages.some(p => p.packageNumber === plan.documentRef),
            "The coordinator must register the current export package.");
          if (data.op === "release") {
            check(management && (plan.state === "PASSED" || (plan.state === "RELEASED" && order.orderStatus !== "READY_FOR_SHIPMENT")));
            await tx.shipmentPlan.update({ where, data: { state: "RELEASED", revision } });
            await tx.order.update({ where: { id: orderId, organizationId, updatedAt: order.updatedAt },
              data: { orderStatus: "READY_FOR_SHIPMENT" } });
          } else {
            check(shipping && plan.state === "RELEASED" && order.orderStatus === "READY_FOR_SHIPMENT");
            const totals = balance(ordered, plan.packing.totalPcsPacked, plan.dispatches);
            check(data.pieces <= totals.available && new Date(data.shippedOn) <= new Date(),
              "Check the dispatch date and outstanding pieces.");
            await tx.shipmentPlan.update({ where, data: { revision } });
            if (data.pieces === totals.remaining) await tx.exportDocumentPackage.updateMany({
              where: { organizationId, orderId, packingListId: plan.packingListId, packageNumber: plan.documentRef },
              data: { status: "DISPATCHED" },
            });
            await tx.dispatch.create({ data: { orderId, organizationId, pieces: data.pieces, reference: data.reference,
              shippedOn: new Date(data.shippedOn), recordedBy: userId } });
            await tx.order.update({ where: { id: orderId, organizationId, updatedAt: order.updatedAt },
              data: { orderStatus: data.pieces === totals.remaining ? "COMPLETED" : "READY_FOR_SHIPMENT" } });
          }
        }
      }
      if (order.orderStatus === "READY_FOR_SHIPMENT" && data.op !== "dispatch" && data.op !== "release") {
        await tx.order.update({ where: { id: orderId, organizationId, updatedAt: order.updatedAt },
          data: { orderStatus: "PACKING" } });
      }
      await tx.auditLog.create({ data: { organizationId, userId, module: "SHIPPING", entityType: "Order",
        entityId: orderId, action: data.op.toUpperCase(), newState: data } });
    }, { isolationLevel: "Serializable" });
  } catch (e) {
    return { error: e instanceof Refused ? e.message : "Check the reference and refresh before retrying." };
  }
  revalidatePath("/dashboard", "layout");
  revalidatePath("/production");
  return { success: "Shipment updated." };
}
