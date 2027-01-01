import type { Prisma } from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { managesOffice, type Authority } from "./team-access";

export const operationsReady = cache(async () => {
  const [result] = await prisma.$queryRaw<{ ready: boolean }[]>`
    SELECT to_regclass('"FloorAssignment"') IS NOT NULL AND
      to_regclass('"SupplierReporter"') IS NOT NULL AND
      EXISTS (SELECT 1 FROM pg_enum WHERE enumtypid = to_regtype('"RequisitionStatus"')
        AND enumlabel = 'APPROVED') AS ready`;
  return result.ready;
});

// Call only after filtering requisitions by the actor's current order scope.
export function canReview(actor: Authority, req: { requestedByUserId: string | null; orderId: string | null }) {
  return !!req.requestedByUserId && actor.userId !== req.requestedByUserId &&
    (managesOffice(actor) || (!!req.orderId && actor.role === "MARKETING_DEPARTMENT" &&
      actor.title === "MERCHANDISING_MANAGER"));
}

export function allowedStage(ids: unknown, stageId: string) {
  return ids == null || (Array.isArray(ids) && ids.includes(stageId));
}

export function floorLabels(order: { id: string; buyerName: string; poNumber: string | null },
  access: { showBuyer: boolean; showPo: boolean }) {
  return {
    reference: "Work " + order.id.slice(-8).toUpperCase(),
    buyer: access.showBuyer ? order.buyerName : null,
    po: access.showPo ? order.poNumber : null,
  };
}

export function availableUnits(stages: { id: string }[], index: number, total: number,
  logs: { orderStageId: string; quantity: number }[]) {
  const count = (id: string) => logs.reduce((n, l) => n + (l.orderStageId === id ? l.quantity : 0), 0);
  const completed = count(stages[index].id);
  const capacity = index === 0 ? total : Math.min(total, count(stages[index - 1].id));
  return { completed, remaining: Math.max(0, capacity - completed) };
}

// Only explicit production gates block output. Ordinary samples remain independent.
export const pendingGate = {
  isProductionGate: true,
  status: { notIn: ["CANCELLED", "SUPERSEDED"] },
  OR: [{ isProductionReleased: false }, { isHold: true }, { status: { not: "PRODUCTION_RELEASED" } }],
} satisfies Prisma.SampleRequestWhereInput;
