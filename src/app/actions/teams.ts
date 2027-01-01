"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { shipmentsReady } from "@/lib/shipments";
import { operationsReady } from "@/lib/operations";
import { staffAuthority } from "@/lib/team-store";
import { acceptsGrant, activeWindow, canAllocate, managesOffice, supervises, titleNames } from "@/lib/team-access";

const id = z.string().trim().min(1).max(128);
const optionalId = z.union([id, z.literal("")]);
const command = z.discriminatedUnion("op", [
  z.object({ op: z.literal("staffRole"), employee: id, team: optionalId,
    previous: z.enum(["PRODUCTION_DEPARTMENT", "MARKETING_DEPARTMENT"]),
    title: z.union([z.enum(Object.keys(titleNames) as (keyof typeof titleNames)[]), z.enum(["TEAM_LEADER","MARKETING_DEPARTMENT"])]) }),
  z.object({ op: z.literal("create"), name: z.string().trim().min(2).max(60) }),
  z.object({ op: z.literal("title"), employee: id, title: z.enum(Object.keys(titleNames) as (keyof typeof titleNames)[]) }),
  z.object({ op: z.literal("seat"), employee: id, team: id, seat: z.enum(["member", "lead", "remove"]) }),
  z.object({ op: z.literal("assign"), order: id, previous: optionalId, originalTeam: optionalId,
    employee: optionalId, team: optionalId }),
  z.object({ op: z.literal("grant"), order: id, employee: id, kind: z.enum(["VIEW", "COVER", "ASSIST"]),
    start: z.iso.date().or(z.literal("")), end: z.iso.date().or(z.literal("")) }),
  z.object({ op: z.literal("revoke"), grant: id }),
  z.object({ op: z.literal("followup"), grant: id, note: z.string().trim().min(1).max(500) }),
  z.object({ op: z.literal("depart"), employee: id, replacement: optionalId, confirm: z.literal("yes") }),
]);

class Refused extends Error {}
function requireRule(value: unknown, message = "This operation is not permitted."): asserts value {
  if (!value) throw new Refused(message);
}

export async function changeWork(_previous: { error?: string; success?: string }, form: FormData) {
  const parsed = command.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Check the required fields, dates and selections." };
  const data = parsed.data;
  const context = await getOrgContext();
  const organizationId = context.organization.id;
  const userId = context.userId;
  if (!context.teamsEnabled || form.get("office") !== organizationId) return { error: "Refresh this workspace." };
  if (!(await getSubscriptionAccess(organizationId, context.subscription)).canAccess)
    return { error: "An active subscription is required." };

  const shipping = data.op === "depart" && await shipmentsReady();
  const handover = data.op === "depart" && await operationsReady();
  try {
    await prisma.$transaction(async tx => {
      const actor = await staffAuthority(tx, organizationId, userId);
      requireRule(actor);
      const manager = managesOffice(actor);
      const now = new Date();
      const employee = "employee" in data && data.employee
        ? await staffAuthority(tx, organizationId, data.employee) : null;
      if (data.op !== "staffRole" && "employee" in data && data.employee) requireRule(employee, "Select an active office member.");
      if ("team" in data && data.team) requireRule(await tx.officeTeam.findFirst({
        where: { organizationId, id: data.team },
      }));
      let entityId = organizationId;
      let entityType = "OfficeTeam";
      if (data.op === "staffRole") {
        requireRule(actor.role === "OWNER" && data.employee !== userId);
        const member = await tx.orgMembership.findFirst({
          where: { organizationId, userId: data.employee, role: data.previous, deletedAt: null, user: { deletedAt: null } },
          select: { id: true },
        });
        requireRule(member, "Membership changed. Refresh the page.");
        const key = { organizationId, userId: data.employee };
        if (data.previous === "PRODUCTION_DEPARTMENT") {
          requireRule(!await tx.floorAssignment.findFirst({ where: key }), "Reassign production work before changing departments.");
          await tx.orgMembership.update({ where: { id: member.id }, data: { role: "MARKETING_DEPARTMENT" } });
        }
        if (data.title === "TEAM_LEADER") {
          requireRule(data.team, "Choose a team.");
          await tx.teamSeat.upsert({
            where: { teamId_userId: { teamId: data.team, userId: data.employee } },
            create: { ...key, teamId: data.team, leads: true }, update: { leads: true },
          });
        } else {
          if (data.title !== "ASSISTANT") await tx.workGrant.updateMany({
            where: { organizationId, kind: "ASSIST", recipientId: data.employee, revokedAt: null }, data: { revokedAt: now },
          });
          if (data.title === "MARKETING_DEPARTMENT") await tx.officePosition.deleteMany({ where: key });
          else await tx.officePosition.upsert({
            where: { userId_organizationId: key },
            create: { ...key, title: data.title }, update: { title: data.title },
          });
        }
        entityId = data.employee;
        entityType = "OrgMembership";
      } else if (data.op === "create") {
        requireRule(manager);
        const name = data.name.replace(/\s+/g, " ");
        requireRule(!await tx.officeTeam.findFirst({
          where: { organizationId, name: { equals: name, mode: "insensitive" } },
        }), "A team with this name already exists.");
        entityId = (await tx.officeTeam.create({ data: { organizationId, name } })).id;
      } else if (data.op === "title") {
        requireRule(actor.role === "OWNER" && employee);
        if (data.title !== "ASSISTANT") await tx.workGrant.updateMany({
          where: { organizationId, kind: "ASSIST", recipientId: data.employee, revokedAt: null }, data: { revokedAt: now },
        });
        entityType = "OfficePosition";
        entityId = data.employee;
        await tx.officePosition.upsert({
          where: { userId_organizationId: { userId: data.employee, organizationId } },
          create: { userId: data.employee, organizationId, title: data.title },
          update: { title: data.title },
        });
      } else if (data.op === "seat") {
        requireRule(manager && employee);
        entityId = data.team;
        const seat = { organizationId, teamId: data.team, userId: data.employee };
        if (data.seat === "remove") {
          if (context.inquiryTeams) requireRule(!await tx.inquiryRecipient.findFirst({ where: {
            supplierOrgId: organizationId, assignedUserId: data.employee,
            inquiry: { convertedOrderId: null, desks: { some: { organizationId, teamId: data.team } } },
          } }), "Reassign this employee's inquiries first.");
          requireRule(!await tx.order.findFirst({ where: {
            organizationId, deletedAt: null, merchandiserUserId: data.employee,
            allocation: { teamId: data.team },
          } }), "Transfer this member's orders before removing them from the team.");
          await tx.teamSeat.deleteMany({ where: seat });
        } else {
          const leads = data.seat === "lead";
          await tx.teamSeat.upsert({
            where: { teamId_userId: { teamId: data.team, userId: data.employee } },
            create: { ...seat, leads }, update: { leads },
          });
        }
      } else if (data.op === "depart") {
        requireRule(actor.role === "OWNER" && employee?.role === "MARKETING_DEPARTMENT");
        requireRule(data.employee !== data.replacement, "Choose a different successor.");
        const successor = data.replacement ? await staffAuthority(tx, organizationId, data.replacement) : null;
        const orders = await tx.order.findMany({
          where: { organizationId, merchandiserUserId: data.employee, deletedAt: null },
          select: { id: true, allocation: true },
        });
        if (shipping) requireRule(!await tx.shipmentPlan.findFirst({ where: {
          organizationId, order: { orderStatus: { not: "COMPLETED" } },
          OR: [{ inspectorId: data.employee }, { coordinatorId: data.employee }],
        } }), "Reassign active inspection and shipping duties under Quality & dispatch first.");
        const inquiries = { organizationId, assignedUserId: data.employee };
        const recipients = { supplierOrgId: organizationId, assignedUserId: data.employee };
        const supplier = { organizationId, userId: data.employee };
        if (orders.length || (context.ownershipEnabled && await tx.commercialOwner.count({ where: supplier })) ||
            (handover && await tx.supplierReporter.count({ where: supplier })) || await tx.inquiry.count({ where: inquiries }) ||
            await tx.inquiryRecipient.count({ where: recipients }) || await tx.sampleRequest.count({ where: inquiries })) {
          requireRule(successor, "Choose a successor for the outstanding work.");
          requireRule(orders.every(o => !o.allocation || successor.teamIds.includes(o.allocation.teamId)),
            "Add the successor to each affected team or transfer those orders first.");
          if (context.inquiryTeams) requireRule(!await tx.inquiryRecipient.findFirst({ where: {
            ...recipients, inquiry: { convertedOrderId: null, desks: { some: {
              organizationId, teamId: { notIn: successor.teamIds },
            } } },
          } }), "Choose a successor in each affected inquiry team.");
          await tx.milestoneExecution.updateMany({
            where: { organizationId, responsibleUserId: data.employee, status: { not: "COMPLETED" },
              schedule: { orderId: { in: orders.map(o => o.id) } } },
            data: { responsibleUserId: successor.userId },
          });
          await tx.order.updateMany({ where: { organizationId, id: { in: orders.map(o => o.id) } },
            data: { merchandiserUserId: successor.userId } });
          const transfer = { assignedUserId: successor.userId };
          await tx.inquiry.updateMany({ where: inquiries, data: transfer });
          await tx.inquiryRecipient.updateMany({ where: recipients, data: transfer });
          if (context.ownershipEnabled) await tx.commercialOwner.updateMany({ where: supplier, data: { userId: successor.userId } });
          if (handover) await tx.supplierReporter.updateMany({ where: supplier, data: { userId: successor.userId } });
          await tx.sampleRequest.updateMany({ where: inquiries, data: transfer });
        }
        const member = { organizationId, userId: data.employee };
        await tx.workGrant.updateMany({ where: { organizationId, revokedAt: null, OR: [
          { recipientId: data.employee }, { issuerId: data.employee }, { orderId: { in: orders.map(o => o.id) } },
        ] }, data: { revokedAt: now } });
        await tx.teamSeat.deleteMany({ where: member });
        await tx.officePosition.deleteMany({ where: member });
        await tx.orgMembership.updateMany({ where: member, data: { deletedAt: now } });
        const departing = await tx.user.findUniqueOrThrow({ where: { id: data.employee }, select: { email: true } });
        await tx.teamInvite.updateMany({ where: { organizationId, status: "PENDING", role: { not: "BUYER" },
          invitedEmail: { equals: departing.email, mode: "insensitive" } }, data: { status: "EXPIRED" } });
        entityType = "OrgMembership";
        entityId = data.employee;
      } else if (data.op === "revoke" || data.op === "followup") {
        const grant = await tx.workGrant.findFirst({
          where: { organizationId, id: data.grant, revokedAt: null, order: { deletedAt: null },
            ...(data.op === "followup" ? activeWindow(now) : {}) },
          include: { order: { select: { allocation: true } } },
        });
        requireRule(grant);
        const team = grant.order.allocation?.teamId;
        if (data.op === "revoke") {
          requireRule(grant.issuerId === userId || supervises(actor, team));
          await tx.workGrant.update({ where: { id: grant.id }, data: { revokedAt: now } });
        } else {
          requireRule(grant.kind === "COVER" && grant.recipientId === userId && acceptsGrant(actor.ledTeamIds, team));
        }
        entityId = grant.orderId;
        entityType = "Order";
      } else {
        const order = await tx.order.findFirst({
          where: { organizationId, id: data.order, deletedAt: null }, include: { allocation: true },
        });
        requireRule(order);
        const team = order.allocation?.teamId ?? null;
        entityId = order.id;
        entityType = "Order";
        if (data.op === "assign") {
          requireRule(canAllocate(actor, team, data.team || null));
          requireRule((data.previous || null) === order.merchandiserUserId && (data.originalTeam || null) === team,
            "Another person changed this assignment. Refresh and try again.");
          requireRule(!data.team || !employee || employee.teamIds.includes(data.team),
            "The assignee must belong to the selected team.");
          if (team !== (data.team || null) || order.merchandiserUserId !== (data.employee || null)) {
            await tx.milestoneExecution.updateMany({ where: {
              organizationId, schedule: { orderId: order.id }, status: { not: "COMPLETED" },
            }, data: { responsibleUserId: data.employee || null } });
            await tx.sampleRequest.updateMany({ where: {
              organizationId, orderId: order.id, status: { notIn: ["CANCELLED","SUPERSEDED","PRODUCTION_RELEASED"] },
            }, data: { assignedUserId: data.employee || null } });
            await tx.workGrant.updateMany({ where: { organizationId, orderId: order.id, revokedAt: null },
              data: { revokedAt: now } });
          }
          await tx.order.update({ where: { id: order.id, organizationId },
            data: { merchandiserUserId: data.employee || null } });
          if (data.team) await tx.teamAllocation.upsert({
            where: { orderId: order.id }, create: { organizationId, orderId: order.id, teamId: data.team },
            update: { teamId: data.team },
          });
          else await tx.teamAllocation.deleteMany({ where: { organizationId, orderId: order.id } });
        } else {
          requireRule(supervises(actor, team) || (data.kind === "COVER" && order.merchandiserUserId === userId));
          requireRule(employee && employee.userId !== userId && employee.userId !== order.merchandiserUserId,
            "Select another employee who does not already own the order.");
          requireRule(acceptsGrant(employee.ledTeamIds, team), "Leaders cannot receive work outside their teams.");
          if (data.kind === "ASSIST") requireRule(employee.title === "ASSISTANT", "Select a designated assistant.");
          const startsAt = data.start ? new Date(data.start) : now;
          const endsAt = data.end ? new Date(new Date(data.end).getTime() + 86400000) : null;
          requireRule(data.kind !== "COVER" || (data.start && endsAt), "Leave cover requires both dates.");
          requireRule(!endsAt || (endsAt > startsAt && endsAt > now), "Choose a valid end date.");
          const key = { organizationId, orderId: order.id, recipientId: data.employee, kind: data.kind };
          requireRule(!await tx.workGrant.findFirst({ where: { ...key, revokedAt: null,
            OR: [{ endsAt: null }, { endsAt: { gt: now } }] } }), "Revoke the existing grant before replacing it.");
          await tx.workGrant.create({ data: { ...key, issuerId: userId, startsAt, endsAt } });
        }
      }
      await tx.auditLog.create({ data: {
        organizationId, userId, module: "TEAMS", entityType, entityId,
        action: data.op.toUpperCase(), newState: data,
      } });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    return { error: error instanceof Refused ? error.message : "Change not saved. Refresh and try again." };
  }
  revalidatePath("/dashboard", "layout");
  return { success: data.op === "followup" ? "Follow-up recorded." : "Changes saved." };
}
