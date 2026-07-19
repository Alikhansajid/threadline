"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { STAGE_ORDER, type OrderStageType } from "@/lib/stage-order";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { notifyBuyersOfProgress } from "@/app/actions/buyer";

export async function getOrgContext() {
  const { userId, orgId } = await auth();
  if (!userId) {
    throw new Error("Unauthorized: Must be signed in.");
  }
  if (!orgId) {
    throw new Error("Organization not found. Please ensure you are logged into an organization.");
  }

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });

  if (!organization) {
    throw new Error("Organization not found in database.");
  }

  return { userId, orgId, organization };
}

export async function getStageDistribution(organizationId?: string) {
  const orgId = organizationId ?? (await getOrgContext()).organization.id;

  const lineItems = await prisma.orderLineItem.findMany({
    where: {
      organizationId: orgId,
      deletedAt: null,
    },
    include: {
      stageProgress: true,
    },
  });

  const distribution = {
    CUTTING: 0,
    STITCHING: 0,
    DYEING_PRINTING: 0,
    FINISHING: 0,
    QC: 0,
    PACKED: 0,
    SHIPPED: 0,
  };

  for (const item of lineItems) {
    const sumsByStage: Record<OrderStageType, number> = {
      CUTTING: 0,
      STITCHING: 0,
      DYEING_PRINTING: 0,
      FINISHING: 0,
      QC: 0,
      PACKED: 0,
      SHIPPED: 0,
    };

    for (const log of item.stageProgress) {
      sumsByStage[log.stage as OrderStageType] += log.quantity;
    }

    for (let i = 0; i < STAGE_ORDER.length; i++) {
      const stage = STAGE_ORDER[i];
      const nextStage = STAGE_ORDER[i + 1];

      const currentStageTotal = sumsByStage[stage];
      const nextStageTotal = nextStage ? sumsByStage[nextStage] : 0;

      const unitsAtThisStage = Math.max(0, currentStageTotal - nextStageTotal);
      distribution[stage] += unitsAtThisStage;
    }
  }

  return distribution;
}

export async function validateProgressLog(
  stage: OrderStageType,
  quantity: number,
  lineItemTotalQty: number,
  stageProgress: { stage: string; quantity: number }[]
) {
  if (quantity <= 0) {
    return { error: "Quantity must be greater than zero." };
  }

  const cumulative: Record<string, number> = {
    CUTTING: 0,
    STITCHING: 0,
    DYEING_PRINTING: 0,
    FINISHING: 0,
    QC: 0,
    PACKED: 0,
    SHIPPED: 0,
  };

  for (const log of stageProgress) {
    cumulative[log.stage] += log.quantity;
  }

  const stageIndex = STAGE_ORDER.indexOf(stage);
  if (stageIndex === -1) {
    return { error: "Invalid stage." };
  }

  const currentStageCumulative = cumulative[stage];
  const newCumulative = currentStageCumulative + quantity;

  if (stage === "CUTTING") {
    if (newCumulative > lineItemTotalQty) {
      return {
        error: `Cannot log ${quantity} units. Total logged at CUTTING would be ${newCumulative}, which exceeds the total quantity of ${lineItemTotalQty}.`,
      };
    }
  } else {
    const previousStage = STAGE_ORDER[stageIndex - 1];
    const previousStageCumulative = cumulative[previousStage];

    if (newCumulative > previousStageCumulative) {
      return {
        error: `Cannot log ${quantity} units at ${stage}. Total logged would be ${newCumulative}, but only ${previousStageCumulative} units have been logged at ${previousStage}.`,
      };
    }
  }

  return { success: true };
}

export async function logProductionProgress(data: {
  orderLineItemId: string;
  stage: OrderStageType;
  quantity: number;
  operatorUnit?: string;
  defectRate?: number;
  stageStatus?: string;
}) {
  const { userId, organization, role } = await getOrgContextWithRole();
  if (role !== "OWNER" && role !== "PRODUCTION_MANAGER") {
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

  const validation = await validateProgressLog(data.stage, data.quantity, lineItem.totalQty, lineItem.stageProgress);
  if (validation.error) {
    return { error: validation.error };
  }

  try {
    await prisma.stageProgressLog.create({
      data: {
        orderLineItemId: data.orderLineItemId,
        organizationId: lineItem.organizationId,
        stage: data.stage,
        quantity: data.quantity,
        operatorUnit: data.operatorUnit || undefined,
        defectRate: data.defectRate || undefined,
        stageStatus: data.stageStatus || undefined,
        loggedByUserId: userId,
      },
    });

    // Fire-and-forget — email failure must never block the progress log
    notifyBuyersOfProgress(lineItem.orderId, { stageName: data.stage }).catch(console.error);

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
  const { organization } = await getOrgContext();

  const orders = await prisma.order.findMany({
    where: { organizationId: organization.id, deletedAt: null },
    include: {
      lineItems: {
        where: { deletedAt: null },
        include: {
          stageProgress: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Filter out fully shipped ones if desired, or let the client do it
  return orders;
}

export async function getOrderProgressData(orderId: string) {
  const { organization } = await getOrgContext();

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      lineItems: {
        include: {
          stageProgress: {
            orderBy: { loggedAt: "desc" }
          },
        },
      },
    },
  });

  if (!order || order.organizationId !== organization.id || order.deletedAt !== null) {
    return { error: "Order not found." };
  }

  return { order };
}
