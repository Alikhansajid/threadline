"use server";

import { orderScope } from "@/lib/order-scope";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { allowedStage, availableUnits, operationsReady, pendingGate } from "@/lib/operations";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { getStaffContext, getOrgContext, getOrgContextWithRole } from "@/lib/auth-helpers";
import { notifyBuyersOfProgress } from "@/lib/buyer-notifications";
import { logActivity } from "@/lib/activity";

export async function getStageDistribution(orders: {
  stages: { id: string; name: string; sequence: number; color: string }[];
  lineItems: { totalQty: number; stageProgress: { orderStageId: string; quantity: number }[] }[];
}[]) {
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

export async function logProductionProgress(data: {
  orderLineItemId: string; orderStageId: string; quantity: number;
  operatorUnit?: string; defectRate?: number; stageStatus?: string;
}) {
  const ctx = await getStaffContext();
  const { userId, organization, role } = ctx;
  if (role !== "OWNER" && role !== "PRODUCTION_DEPARTMENT") return { error: "Unauthorized" };
  if (!data || typeof data.orderLineItemId !== "string" || typeof data.orderStageId !== "string" ||
      !Number.isSafeInteger(data.quantity) || data.quantity <= 0 ||
      (data.defectRate != null && (!Number.isFinite(data.defectRate) || data.defectRate < 0 || data.defectRate > 100)) ||
      [data.operatorUnit, data.stageStatus].some(v => v != null && (typeof v !== "string" || v.length > 100)))
    return { error: "Check quantity, stage and defect rate." };
  if (!(await getSubscriptionAccess(organization.id, ctx.subscription)).canAccess ||
      (ctx.isProductionDepartment && !await operationsReady())) return { error: "Production reporting unavailable." };
  try {
    const result = await prisma.$transaction(async tx => {
      const organizationId = organization.id;
      const member = await tx.orgMembership.findFirst({ where: { organizationId, userId, role,
        deletedAt: null, user: { deletedAt: null } } });
      if (!member) return null;
      const line = await tx.orderLineItem.findFirst({
        where: { id: data.orderLineItemId, organizationId, deletedAt: null,
          order: { ...orderScope(ctx), sampleRequests: { none: { ...pendingGate, organizationId } }, orderStatus: { notIn: ["COMPLETED","ON_HOLD"] } } },
        include: { stageProgress: true, order: { select: { stages: { where: { organizationId }, orderBy: { sequence: "asc" } } } } },
      });
      if (!line) return null;
      const stages = line.order.stages;
      const index = stages.findIndex(s => s.id === data.orderStageId);
      if (index < 0) return null;
      if (ctx.isProductionDepartment) {
        const rule = await tx.orderVisibilityRule.findFirst({ where: { orderId: line.orderId, organizationId, role } });
        if (!allowedStage(rule?.visibleStageIds, data.orderStageId)) return null;
      }
      if (availableUnits(stages, index, line.totalQty, line.stageProgress).remaining < data.quantity) return null;
      await tx.stageProgressLog.create({ data: { organizationId, orderLineItemId: line.id, loggedByUserId: userId,
        orderStageId: data.orderStageId, quantity: data.quantity, operatorUnit: data.operatorUnit,
        defectRate: data.defectRate, stageStatus: data.stageStatus } });
      return { orderId: line.orderId, name: stages[index].name, style: line.styleName };
    }, { isolationLevel: "Serializable" });
    if (!result) return { error: "Check the assignment, sample release, stage and remaining units." };
    await notifyBuyersOfProgress(result.orderId, { stageName: result.name }).catch(console.error);
    await logActivity({ orgId: organization.id, userId, orderId: result.orderId,
      action: "logged " + data.quantity + " units at " + result.name + " for style " + result.style }).catch(console.error);
    revalidatePath("/production");
    revalidatePath("/dashboard", "layout");
    return { success: true };
  } catch {
    return { error: "Output not saved. Refresh and try again." };
  }
}

export async function getActiveOrdersWithLineItems(ids?:string[], offset=0) {
  const context = await getOrgContextWithRole();
  const { organization, role } = context;

  if(ids!==undefined && (!Array.isArray(ids)||ids.length>10||!ids.every(id=>typeof id==="string")))throw Error("Invalid order list");
  const organizationId=organization.id;
  const orders=await prisma.order.findMany({
    where:{...orderScope(context),...(ids?{id:{in:ids}}:{})},
    skip:ids?0:Number.isSafeInteger(offset)?Math.max(0,offset):0,take:ids?10:11,
    orderBy:[{createdAt:"desc"},{id:"desc"}],
    select:{id:true,poNumber:true,buyerName:true,deadline:true,
      stages:{where:{organizationId},orderBy:{sequence:"asc"},select:{id:true,name:true,color:true,sequence:true,isFinal:true}},
      lineItems:{where:{organizationId,deletedAt:null},select:{
        id:true,itemCode:true,styleName:true,totalQty:true,color:true,fabricGsm:true,fabricType:true,
        stageProgress:{where:{organizationId},select:{quantity:true,loggedAt:true,orderStageId:true}}
      }}
    }
  });
  const rules=role==="OWNER"?[]:await prisma.orderVisibilityRule.findMany({
    where:{organizationId,role,orderId:{in:orders.map(o=>o.id)}}
  });
  const visible=orders.slice(0,10).map(order=>{
    const rule=rules.find(r=>r.orderId===order.id);
    const stages=order.stages.filter(s=>allowedStage(rule?.visibleStageIds,s.id));
    const allowed=new Set(stages.map(s=>s.id));
    return {...order,stages,buyerName:rule?.showBuyerName===false?"Confidential":order.buyerName,
      deadline:rule?.showDeadline===false?null:order.deadline,
      lineItems:order.lineItems.map(item=>({...item,stageProgress:item.stageProgress.filter(log=>allowed.has(log.orderStageId))}))};
  });
  return {orders:visible,more:orders.length>10};
}

export async function getOrderProgressData(orderId: string) {
  const context = await getOrgContext();
  const { organization } = context;

  const order = await prisma.order.findUnique({
    where: { id: orderId, ...orderScope(context) },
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
