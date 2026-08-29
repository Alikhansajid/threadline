"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getOrgContext, getOrgContextWithRole } from "@/lib/auth-helpers";
import { notifyBuyersOfProgress } from "@/app/actions/buyer";
import { logActivity } from "@/lib/activity";

export async function getStageDistribution(organizationId?: string, preFetchedOrders?: any[]) {
  const orgId = organizationId ?? (await getOrgContext()).organization.id;

  const orders = preFetchedOrders ?? await prisma.order.findMany({
    where: {
      organizationId: orgId,
      deletedAt: null,
    },
    include: {
      stages: {
        orderBy: { sequence: "asc" },
      },
      lineItems: {
        where: { deletedAt: null },
        include: {
          stageProgress: true,
        },
      },
    },
  });

  let totalLineItemQty = 0;
  const stageNameCounts: Record<string, { name: string; color: string; count: number; sequence: number }> = {};

  for (const order of orders) {
    const stages = order.stages;
    if (stages.length === 0) continue;

    for (const item of order.lineItems) {
      totalLineItemQty += item.totalQty;

      const sumsByOrderStageId: Record<string, number> = {};
      for (const s of stages) {
        sumsByOrderStageId[s.id] = 0;
      }

      for (const log of item.stageProgress) {
        if (sumsByOrderStageId[log.orderStageId] !== undefined) {
          sumsByOrderStageId[log.orderStageId] += log.quantity;
        }
      }

      for (let i = 0; i < stages.length; i++) {
        const stage = stages[i];
        const nextStage = stages[i + 1];

        const currentStageTotal = sumsByOrderStageId[stage.id] || 0;
        const nextStageTotal = nextStage ? sumsByOrderStageId[nextStage.id] || 0 : 0;

        const unitsAtThisStage = Math.max(0, currentStageTotal - nextStageTotal);

        if (!stageNameCounts[stage.name]) {
          stageNameCounts[stage.name] = {
            name: stage.name,
            color: stage.color,
            count: 0,
            sequence: stage.sequence,
          };
        }
        stageNameCounts[stage.name].count += unitsAtThisStage;
      }
    }
  }

  const stageDistribution = Object.values(stageNameCounts).map((item) => ({
    stage: {
      id: item.name,
      name: item.name,
      color: item.color,
      sequence: item.sequence,
    },
    unitsCurrentlyAt: item.count,
  }));

  const totalActiveUnits = stageDistribution.reduce((a, b) => a + b.unitsCurrentlyAt, 0);
  const preProductionUnits = Math.max(0, totalLineItemQty - totalActiveUnits);

  return {
    stageDistribution,
    preProductionUnits,
    totalLineItemQty,
    totalActiveUnits,
  };
}

export async function validateProgressLog(
  orderStageId: string,
  quantity: number,
  lineItemTotalQty: number,
  stageProgress: { orderStageId: string; quantity: number }[],
  organizationId: string
) {
  if (quantity <= 0) {
    return { error: "Quantity must be greater than zero." };
  }

  const targetStage = await prisma.orderStage.findUnique({
    where: { id: orderStageId },
  });

  if (!targetStage || targetStage.organizationId !== organizationId) {
    return { error: "Invalid stage." };
  }

  const stages = await prisma.orderStage.findMany({
    where: { orderId: targetStage.orderId },
    orderBy: { sequence: "asc" },
  });

  const cumulative: Record<string, number> = {};
  for (const s of stages) {
    cumulative[s.id] = 0;
  }
  for (const log of stageProgress) {
    if (cumulative[log.orderStageId] !== undefined) {
      cumulative[log.orderStageId] += log.quantity;
    }
  }

  const newCumulative = (cumulative[targetStage.id] || 0) + quantity;

  if (targetStage.sequence === 1) {
    if (newCumulative > lineItemTotalQty) {
      return {
        error: `Cannot log ${quantity} units. Total logged at ${targetStage.name} would be ${newCumulative}, which exceeds total order quantity of ${lineItemTotalQty}.`,
      };
    }
  } else {
    const previousStage = stages.find((s) => s.sequence === targetStage.sequence - 1);
    const previousStageCumulative = previousStage ? cumulative[previousStage.id] || 0 : 0;

    if (newCumulative > previousStageCumulative) {
      return {
        error: `Cannot log ${quantity} units at ${targetStage.name}. Total logged would be ${newCumulative}, but only ${previousStageCumulative} units have been logged at ${previousStage?.name || "previous stage"}.`,
      };
    }
  }

  return { success: true, targetStage };
}

export async function logProductionProgress(data: {
  orderLineItemId: string;
  orderStageId: string;
  quantity: number;
  operatorUnit?: string;
  defectRate?: number;
  stageStatus?: string;
}) {
  const { userId, organization, role } = await getOrgContextWithRole();
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") {
    return { error: "Unauthorized" };
  }

  const lineItem = await prisma.orderLineItem.findUnique({
    where: { id: data.orderLineItemId },
    include: {
      stageProgress: true,
    },
  });

  if (!lineItem || lineItem.organizationId !== organization.id) {
    return { error: "Line item not found." };
  }

  const validation = await validateProgressLog(
    data.orderStageId,
    data.quantity,
    lineItem.totalQty,
    lineItem.stageProgress,
    organization.id
  );
  if (validation.error || !validation.targetStage) {
    return { error: validation.error || "Stage validation failed." };
  }

  try {
    await prisma.stageProgressLog.create({
      data: {
        orderLineItemId: data.orderLineItemId,
        organizationId: lineItem.organizationId,
        orderStageId: data.orderStageId,
        quantity: data.quantity,
        operatorUnit: data.operatorUnit || undefined,
        defectRate: data.defectRate || undefined,
        stageStatus: data.stageStatus || undefined,
        loggedByUserId: userId,
      },
    });

    // Fire-and-forget — email failure must never block progress logging
    notifyBuyersOfProgress(lineItem.orderId, { stageName: validation.targetStage.name }).catch(console.error);

    await logActivity({
      orgId: lineItem.organizationId,
      userId,
      action: `logged ${data.quantity} units at ${validation.targetStage.name} for style ${lineItem.styleName}`,
      orderId: lineItem.orderId
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/progress");
    revalidatePath(`/dashboard/orders/${lineItem.orderId}`);
    return { success: true };
  } catch (error: any) {
    console.error("Log Progress Error:", error);
    return { error: error.message || "Failed to log progress." };
  }
}

export async function getActiveOrdersWithLineItems() {
  const { organization, role } = await getOrgContextWithRole();

  const [orders, visibilityRules] = await Promise.all([
    prisma.order.findMany({
      where: { organizationId: organization.id, deletedAt: null },
      include: {
        stages: {
          orderBy: { sequence: "asc" },
        },
        lineItems: {
          where: { deletedAt: null },
          include: {
            stageProgress: {
              include: {
                orderStage: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    role !== "OWNER"
      ? prisma.orderVisibilityRule.findMany({
          where: {
            organizationId: organization.id,
            role,
          },
        })
      : Promise.resolve([]),
  ]);

  if (role !== "OWNER") {
    const rulesMap = new Map(visibilityRules.map((r: any) => [r.orderId, r]));
    for (const order of orders) {
      const rule = rulesMap.get(order.id);
      if (rule) {
        if (!rule.showBuyerName) {
          order.buyerName = "Confidential";
          order.buyerRepresentative = null;
        }
        if (rule.visibleStageIds && Array.isArray(rule.visibleStageIds)) {
          const set = new Set(rule.visibleStageIds);
          order.stages = order.stages.filter((s: any) => set.has(s.id));
        }
      }
    }
  }

  return { orders };
}

export async function getOrderProgressData(orderId: string) {
  const { organization } = await getOrgContext();

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      stages: {
        orderBy: { sequence: "asc" },
      },
      lineItems: {
        include: {
          stageProgress: {
            include: {
              orderStage: true,
            },
            orderBy: { loggedAt: "desc" },
          },
        },
      },
    },
  });

  if (!order || order.organizationId !== organization.id || order.deletedAt !== null) {
    return { error: "Order not found." };
  }

  return { order, stages: order.stages };
}
