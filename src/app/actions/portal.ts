"use server";

import {containsText,textParam,pageNumber,windowFor,type ListParams} from "@/lib/paging";
import { prisma } from "@/lib/prisma";
import { requireOwner } from "@/lib/auth-helpers";
import { OrgRole, Prisma, type OrderVisibilityRule } from "@prisma/client";
import { revalidatePath } from "next/cache";

export type ActionResponse<T> = {
  success?: boolean;
  data?: T;
  error?: string;
};

function normalizeRole(role: string): OrgRole {
  if (role === "PRODUCTION_MANAGER" || role === "PRODUCTION_DEPARTMENT") {
    return "PRODUCTION_DEPARTMENT";
  }
  if (role === "MARKETING" || role === "MARKETING_DEPARTMENT") {
    return "MARKETING_DEPARTMENT";
  }
  return role as OrgRole;
}

// ─────────────────────────────────────────────────────────────────────────────
// FEATURE 1: BUYER MODE (EXTERNAL FACTORIES & ORDERS)
// ─────────────────────────────────────────────────────────────────────────────

export async function createExternalFactory(data: {
  factoryName: string;
  contactPerson?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  location?: string | null;
  notes?: string | null;
}) {
  try {
    const ctx = await requireOwner();

    if (!data.factoryName?.trim()) {
      return { error: "Factory name is required" };
    }

    const factory = await prisma.externalFactory.create({
      data: {
        organizationId: ctx.organization.id,
        factoryName: data.factoryName.trim(),
        contactPerson: data.contactPerson?.trim() || null,
        contactEmail: data.contactEmail?.trim() || null,
        contactPhone: data.contactPhone?.trim() || null,
        location: data.location?.trim() || null,
        notes: data.notes?.trim() || null,
      },
    });

    revalidatePath("/dashboard/buyer-mode");
    return { success: true, data: factory };
  } catch {
    return { error: "Failed to create external factory" };
  }
}

export async function updateExternalFactory(data: {
  id: string;
  factoryName: string;
  contactPerson?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  location?: string | null;
  notes?: string | null;
}) {
  try {
    const ctx = await requireOwner();

    const existing = await prisma.externalFactory.findFirst({
      where: { id: data.id, organizationId: ctx.organization.id },
    });
    if (!existing) return { error: "Factory not found" };

    const updated = await prisma.externalFactory.update({
      where: { id: data.id },
      data: {
        factoryName: data.factoryName.trim(),
        contactPerson: data.contactPerson?.trim() || null,
        contactEmail: data.contactEmail?.trim() || null,
        contactPhone: data.contactPhone?.trim() || null,
        location: data.location?.trim() || null,
        notes: data.notes?.trim() || null,
      },
    });

    revalidatePath("/dashboard/buyer-mode");
    return { success: true, data: updated };
  } catch {
    return { error: "Failed to update external factory" };
  }
}

export async function deleteExternalFactory(id: string): Promise<ActionResponse<boolean>> {
  try {
    const ctx = await requireOwner();

    const existing = await prisma.externalFactory.findFirst({
      where: { id, organizationId: ctx.organization.id },
    });
    if (!existing) return { error: "Factory not found" };

    await prisma.externalFactory.delete({
      where: { id },
    });

    revalidatePath("/dashboard/buyer-mode");
    return { success: true, data: true };
  } catch {
    return { error: "Failed to delete external factory" };
  }
}

export async function getExternalFactories() {
  try {
    const ctx = await requireOwner();
    const factories = await prisma.externalFactory.findMany({
      where: { organizationId: ctx.organization.id },
      orderBy: [{ createdAt: "desc" },{id:"desc"}],
    });
    return { success: true, data: factories };
  } catch {
    return { error: "Failed to fetch external factories" };
  }
}

export async function createExternalOrder(data: {
  externalFactoryId: string;
  poNumber?: string | null;
  styleDescription: string;
  totalQty: number;
  unitPrice?: number | null;
  currency?: string;
  deadline?: Date | string | null;
  paymentTerms?: string | null;
  incoterm?: string | null;
  portalUrl?: string | null;
  notes?: string | null;
}) {
  try {
    const ctx = await requireOwner();

    if (!data.externalFactoryId) return { error: "Factory selection is required" };
    if (!data.styleDescription?.trim()) return { error: "Style description is required" };
    if (!data.totalQty || data.totalQty <= 0) return { error: "Valid total quantity is required" };

    const factory = await prisma.externalFactory.findFirst({
      where: { id: data.externalFactoryId, organizationId: ctx.organization.id },
    });
    if (!factory) return { error: "Selected factory not found" };

    const order = await prisma.externalOrder.create({
      data: {
        organizationId: ctx.organization.id,
        externalFactoryId: data.externalFactoryId,
        poNumber: data.poNumber?.trim() || null,
        styleDescription: data.styleDescription.trim(),
        totalQty: Number(data.totalQty),
        unitPrice: data.unitPrice != null ? Number(data.unitPrice) : null,
        currency: data.currency?.trim() || "USD",
        deadline: data.deadline ? new Date(data.deadline) : null,
        paymentTerms: data.paymentTerms?.trim() || null,
        incoterm: data.incoterm?.trim() || null,
        portalUrl: data.portalUrl?.trim() || null,
        status: "PENDING",
        notes: data.notes?.trim() || null,
      },
    });

    revalidatePath("/dashboard/buyer-mode");
    return { success: true, data: order };
  } catch {
    return { error: "Failed to create external order" };
  }
}

export async function updateExternalOrder(data: {
  id: string;
  externalFactoryId?: string;
  poNumber?: string | null;
  styleDescription?: string;
  totalQty?: number;
  unitPrice?: number | null;
  currency?: string;
  deadline?: Date | string | null;
  paymentTerms?: string | null;
  incoterm?: string | null;
  portalUrl?: string | null;
  status?: string;
  notes?: string | null;
}) {
  try {
    const ctx = await requireOwner();

    const existing = await prisma.externalOrder.findFirst({
      where: { id: data.id, organizationId: ctx.organization.id },
    });
    if (!existing) return { error: "External order not found" };

    if (data.externalFactoryId && !await prisma.externalFactory.findFirst({
      where: { id: data.externalFactoryId, organizationId: ctx.organization.id },
    })) return { error: "Factory unavailable" };
    const updated = await prisma.externalOrder.update({
      where: { id: data.id, organizationId: ctx.organization.id },
      data: {
        ...(data.externalFactoryId ? { externalFactoryId: data.externalFactoryId } : {}),
        ...(data.poNumber !== undefined ? { poNumber: data.poNumber?.trim() || null } : {}),
        ...(data.styleDescription ? { styleDescription: data.styleDescription.trim() } : {}),
        ...(data.totalQty ? { totalQty: Number(data.totalQty) } : {}),
        ...(data.unitPrice !== undefined ? { unitPrice: data.unitPrice != null ? Number(data.unitPrice) : null } : {}),
        ...(data.currency ? { currency: data.currency.trim() } : {}),
        ...(data.deadline !== undefined ? { deadline: data.deadline ? new Date(data.deadline) : null } : {}),
        ...(data.paymentTerms !== undefined ? { paymentTerms: data.paymentTerms?.trim() || null } : {}),
        ...(data.incoterm !== undefined ? { incoterm: data.incoterm?.trim() || null } : {}),
        ...(data.portalUrl !== undefined ? { portalUrl: data.portalUrl?.trim() || null } : {}),
        ...(data.status ? { status: data.status } : {}),
        ...(data.notes !== undefined ? { notes: data.notes?.trim() || null } : {}),
      },
    });

    revalidatePath("/dashboard/buyer-mode");
    return { success: true, data: updated };
  } catch {
    return { error: "Failed to update external order" };
  }
}

export async function updateExternalOrderStatus(params: {
  externalOrderId: string;
  status: string;
}) {
  try {
    const ctx = await requireOwner();

    const existing = await prisma.externalOrder.findFirst({
      where: { id: params.externalOrderId, organizationId: ctx.organization.id },
    });
    if (!existing) return { error: "External order not found" };

    const updated = await prisma.externalOrder.update({
      where: { id: params.externalOrderId },
      data: { status: params.status },
    });

    revalidatePath("/dashboard/buyer-mode");
    return { success: true, data: updated };
  } catch {
    return { error: "Failed to update status" };
  }
}

export async function deleteExternalOrder(id: string): Promise<ActionResponse<boolean>> {
  try {
    const ctx = await requireOwner();

    const existing = await prisma.externalOrder.findFirst({
      where: { id, organizationId: ctx.organization.id },
    });
    if (!existing) return { error: "External order not found" };

    await prisma.externalOrder.delete({
      where: { id },
    });

    revalidatePath("/dashboard/buyer-mode");
    return { success: true, data: true };
  } catch {
    return { error: "Failed to delete external order" };
  }
}

export async function logExternalTracking(params: {
  externalOrderId: string;
  stageName: string;
  unitsCompleted?: number | null;
  notes?: string | null;
  loggedAt?: Date | string | null;
  source?: string;
}) {
  try {
    const ctx = await requireOwner();

    if (!params.stageName?.trim()) {
      return { error: "Stage name is required" };
    }

    const order = await prisma.externalOrder.findFirst({
      where: { id: params.externalOrderId, organizationId: ctx.organization.id },
    });
    if (!order) return { error: "External order not found" };

    const entry = await prisma.externalOrderTracking.create({
      data: {
        externalOrderId: params.externalOrderId,
        stageName: params.stageName.trim(),
        unitsCompleted: params.unitsCompleted != null ? Number(params.unitsCompleted) : null,
        notes: params.notes?.trim() || null,
        loggedAt: params.loggedAt ? new Date(params.loggedAt) : new Date(),
        source: params.source || "MANUAL",
      },
    });

    // If order was PENDING, auto-transition to IN_PRODUCTION
    if (order.status === "PENDING") {
      await prisma.externalOrder.update({
        where: { id: order.id },
        data: { status: "IN_PRODUCTION" },
      });
    }

    revalidatePath("/dashboard/buyer-mode");
    return { success: true, data: entry };
  } catch {
    return { error: "Failed to log tracking update" };
  }
}

export async function getExternalOrders(params:ListParams={}) {
  try {
    const ctx=await requireOwner();
    const organizationId=ctx.organization.id;
    const factory=textParam(params.factory);
    const q=textParam(params.q);
    const match=containsText(q);
    const base={organizationId,externalFactory:{organizationId}};
    const where={...base,...(factory?{externalFactoryId:factory}:{}),...(q?{
      OR:[{poNumber:match},{styleDescription:match},{externalFactory:{factoryName:match}}]
    }:{})};
    const active={...base,status:{not:"COMPLETED" as const}};
    const [orders,matched,all,counts,awaiting,due]=await Promise.all([
      prisma.externalOrder.findMany({where,...windowFor(pageNumber(params.page)),
        include:{externalFactory:true,trackingEntries:{orderBy:[{loggedAt:"desc"},{id:"desc"}]}},
        orderBy:[{createdAt:"desc"},{id:"desc"}]}),
      prisma.externalOrder.count({where}),
      prisma.externalOrder.aggregate({where:base,_count:true,_sum:{totalQty:true}}),
      prisma.externalOrder.groupBy({by:["externalFactoryId"],where:active,_count:true}),
      prisma.externalOrder.count({where:{...active,trackingEntries:{none:{loggedAt:{gte:new Date(Date.now()-7*86400000)}}}}}),
      prisma.externalOrder.count({where:{...active,deadline:{lte:new Date(Date.now()+14*86400000)}}}),
    ]);
    return {success:true,data:orders,stats:{matched,total:all._count,units:all._sum.totalQty??0,awaiting,due,
      active:counts.reduce((n,c)=>n+c._count,0),factories:Object.fromEntries(counts.map(c=>[c.externalFactoryId,c._count]))}};
  } catch {
    return { error: "Failed to fetch external orders" };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// FEATURE 2: ORDER VISIBILITY CONTROL
// ─────────────────────────────────────────────────────────────────────────────

export async function createOrUpdateVisibilityRule(input: {
  orderId: string;
  role: string;
  showBuyerName?: boolean;
  showUnitPrice?: boolean;
  showTotalValue?: boolean;
  showDeadline?: boolean;
  showCosting?: boolean;
  visibleStageIds?: string[] | null;
}) {
  try {
    const ctx = await requireOwner();

    const order = await prisma.order.findFirst({
      where: { id: input.orderId, organizationId: ctx.organization.id },
    });
    if (!order) return { error: "Order not found" };

    const normalizedRole = normalizeRole(input.role);

    const rule = await prisma.orderVisibilityRule.upsert({
      where: {
        orderId_role: {
          orderId: input.orderId,
          role: normalizedRole,
        },
      },
      create: {
        organizationId: ctx.organization.id,
        orderId: input.orderId,
        role: normalizedRole,
        showBuyerName: input.showBuyerName ?? true,
        showUnitPrice: input.showUnitPrice ?? false,
        showTotalValue: input.showTotalValue ?? false,
        showDeadline: input.showDeadline ?? true,
        showCosting: input.showCosting ?? false,
        visibleStageIds: input.visibleStageIds === null ? Prisma.DbNull : input.visibleStageIds,
      },
      update: {
        showBuyerName: input.showBuyerName ?? true,
        showUnitPrice: input.showUnitPrice ?? false,
        showTotalValue: input.showTotalValue ?? false,
        showDeadline: input.showDeadline ?? true,
        showCosting: input.showCosting ?? false,
        visibleStageIds: input.visibleStageIds === null ? Prisma.DbNull : input.visibleStageIds,
      },
    });

    revalidatePath(`/dashboard/orders/${input.orderId}`);
    revalidatePath(`/dashboard/orders`);
    return { success: true, data: rule };
  } catch {
    return { error: "Failed to save visibility rule" };
  }
}

export async function getVisibilityRule(params: {
  orderId: string;
  role: string;
}) {
  try {
    await requireOwner();
    const normalizedRole = normalizeRole(params.role);

    const rule = await prisma.orderVisibilityRule.findUnique({
      where: {
        orderId_role: {
          orderId: params.orderId,
          role: normalizedRole,
        },
      },
    });

    return { success: true, data: rule };
  } catch {
    return { error: "Failed to fetch visibility rule" };
  }
}

export async function getVisibilityRulesForOrder(orderId: string) {
  try {
    const ctx = await requireOwner();

    const rules = await prisma.orderVisibilityRule.findMany({
      where: {
        orderId,
        organizationId: ctx.organization.id,
      },
    });

    return { success: true, data: rules };
  } catch {
    return { error: "Failed to fetch visibility rules" };
  }
}

/**
 * Filter an order object based on visibility rules for a given role.
 */
export async function applyVisibilityFiltering<T extends Prisma.OrderGetPayload<{include:{lineItems:true;stages:true}}>>(order: T, rule: OrderVisibilityRule | null, role: OrgRole) {
  if (role === "OWNER") return order;

  const filtered: Omit<T,"deadline"> & { deadline: Date | null; showTotalValue?: boolean; showCosting?: boolean } = { ...order };

  if (rule) {
    if (!rule.showBuyerName) {
      filtered.buyerName = "Confidential";
      filtered.buyerRepresentative = null;
    }
    if (!rule.showUnitPrice && filtered.lineItems) {
      filtered.lineItems = filtered.lineItems.map((li) => ({
        ...li,
        unitPrice: null,
      }));
    }
    if (!rule.showTotalValue) {
      filtered.showTotalValue = false;
    }
    if (!rule.showCosting) {
      filtered.showCosting = false;
    }
    if (!rule.showDeadline) {
      filtered.deadline = null;
    }
    if (rule.visibleStageIds && Array.isArray(rule.visibleStageIds) && filtered.stages) {
      const allowedSet = new Set(rule.visibleStageIds);
      filtered.stages = filtered.stages.filter((s) => allowedSet.has(s.id));
    }
  } else {
    // Safe defaults when no rule exists: hide pricing from Production Manager
    if (role === "PRODUCTION_DEPARTMENT") {
      if (filtered.lineItems) {
        filtered.lineItems = filtered.lineItems.map((li) => ({
          ...li,
          unitPrice: null,
        }));
      }
      filtered.showTotalValue = false;
      filtered.showCosting = false;
    }
  }

  return filtered;
}

export async function previewOrderAsRole(params: {
  orderId: string;
  role: string;
}) {
  try {
    const ctx = await requireOwner();
    const targetRole = normalizeRole(params.role);

    const [order, rule] = await Promise.all([
      prisma.order.findUnique({
        where: { id: params.orderId, organizationId: ctx.organization.id },
        include: {
          stages: { orderBy: { sequence: "asc" } },
          lineItems: {
            include: {
              stageProgress: {
                include: { orderStage: true },
              },
            },
          },
        },
      }),
      prisma.orderVisibilityRule.findUnique({
        where: {
          orderId_role: {
            orderId: params.orderId,
            role: targetRole,
          },
        },
      }),
    ]);

    if (!order) return { error: "Order not found" };

    const filteredOrder = await applyVisibilityFiltering(order, rule, targetRole);
    return { success: true, data: { order: filteredOrder, rule } };
  } catch {
    return { error: "Failed to preview order" };
  }
}
