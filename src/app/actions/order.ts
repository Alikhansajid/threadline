"use server";

import { shipmentsReady } from "@/lib/shipments";
import { orderScope } from "@/lib/order-scope";

import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { notifyBuyersOfOrderUpdate } from "@/lib/buyer-notifications";
import { getOrgContext, getOrgContextWithRole } from "@/lib/auth-helpers";
import { applyVisibilityFiltering } from "@/app/actions/portal";

// ─── Types & Schemas ─────────────────────────────────────────────────────────

export interface SizeRow {
  label: string;
  quantity: number | string;
}

export interface LineItemPayload {
  itemCode: string;
  styleName: string;
  fabricType?: string;
  fabricGsm?: number | string;
  color?: string;
  printDetails?: string;
  unitPrice?: number | string;
  sizes: SizeRow[];
}

export interface StagePayload {
  name: string;
  color: string;
  sequence: number;
  isFinal: boolean;
  isCustom: boolean;
  stageTemplateId?: string | null;
  description?: string | null;
}

export interface CreateOrderPayload {
  buyerName: string;
  buyerRepresentative?: string;
  poNumber?: string;
  proformaInvoiceNo?: string;
  paymentTerms?: string;
  incoterms?: string;
  portOfLoading?: string;
  deadline: string;
  lineItems: LineItemPayload[];
  stages: StagePayload[];
}

export interface UpdateOrderPayload {
  orderId: string;
  buyerName: string;
  buyerRepresentative?: string;
  poNumber?: string;
  proformaInvoiceNo?: string;
  paymentTerms?: string;
  incoterms?: string;
  portOfLoading?: string;
  deadline: string;
  lineItems: LineItemPayload[];
}

const sizeRowSchema = z.object({
  label: z.string().min(1, "Size label is required"),
  quantity: z.union([z.number(), z.string()]),
});

const lineItemSchema = z.object({
  itemCode: z.string().min(1, "Style/Item code is required"),
  styleName: z.string().min(1, "Style description is required"),
  fabricType: z.string().optional(),
  fabricGsm: z.union([z.number(), z.string()]).optional(),
  color: z.string().optional(),
  printDetails: z.string().optional(),
  unitPrice: z.union([z.number(), z.string()]).optional(),
  sizes: z.array(sizeRowSchema).min(1, "At least one size breakdown row is required"),
});

const stageSchema = z.object({
  name: z.string().min(1, "Stage name is required"),
  color: z.string(),
  sequence: z.number(),
  isFinal: z.boolean(),
  isCustom: z.boolean(),
  stageTemplateId: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});

const createOrderSchema = z.object({
  buyerName: z.string().min(1, "Buyer name is required"),
  buyerRepresentative: z.string().optional(),
  poNumber: z.string().optional(),
  proformaInvoiceNo: z.string().optional(),
  paymentTerms: z.string().optional(),
  incoterms: z.string().optional(),
  portOfLoading: z.string().optional(),
  deadline: z.string().min(1, "Deadline date is required"),
  lineItems: z.array(lineItemSchema).min(1, "At least one style line item is required"),
  stages: z.array(stageSchema).min(2, "At least two production stages are required"),
});

const updateOrderSchema = z.object({
  orderId: z.string().min(1, "Order ID is required"),
  buyerName: z.string().min(1, "Buyer name is required"),
  buyerRepresentative: z.string().optional(),
  poNumber: z.string().optional(),
  proformaInvoiceNo: z.string().optional(),
  paymentTerms: z.string().optional(),
  incoterms: z.string().optional(),
  portOfLoading: z.string().optional(),
  deadline: z.string().min(1, "Deadline date is required"),
  lineItems: z.array(lineItemSchema).min(1, "At least one style line item is required"),
});

// ─── Actions ──────────────────────────────────────────────────────────────────

function orderLine(item: z.infer<typeof lineItemSchema>, orderId: string, organizationId: string) {
  const sizeBreakdown: Record<string, number> = {};
  let totalQty = 0;

  for (const sizeRow of item.sizes) {
    const qty = Number(sizeRow.quantity) || 0;
    sizeBreakdown[sizeRow.label.trim()] = qty;
    totalQty += qty;
  }
  return {
    orderId,
    organizationId,
    itemCode: item.itemCode,
    styleName: item.styleName,
    fabricType: item.fabricType || null,
    fabricGsm: item.fabricGsm ? Number(item.fabricGsm) : null,
    color: item.color || null,
    printDetails: item.printDetails || null,
    unitPrice: item.unitPrice ? Number(item.unitPrice) : null,
    sizeBreakdown,
    totalQty,
  };
}

export async function createOrder(data: CreateOrderPayload) {
  const { userId, organization, role } = await getOrgContext();

  const validation = createOrderSchema.safeParse(data);
  if (!validation.success) {
    return { error: validation.error.issues[0].message };
  }

  const validData = validation.data;

  if (!validData.stages || validData.stages.length < 2) {
    return { error: "Please add at least 2 stages to this order's pipeline." };
  }

  const finalCount = validData.stages.filter((s) => s.isFinal).length;
  if (finalCount !== 1) {
    return { error: "Exactly one stage must be marked as the final stage." };
  }

  const subAccess = await getSubscriptionAccess(organization.id);

  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  try {
    const order = await prisma.$transaction(async (tx) => {
      const newOrder = await tx.order.create({
        data: {
          organizationId: organization.id,
          createdByUserId: userId,
          merchandiserUserId: role === "MARKETING_DEPARTMENT" ? userId : null,
          buyerName: validData.buyerName,
          buyerRepresentative: validData.buyerRepresentative || null,
          poNumber: validData.poNumber || null,
          proformaInvoiceNo: validData.proformaInvoiceNo || null,
          paymentTerms: validData.paymentTerms || null,
          incoterms: validData.incoterms || null,
          portOfLoading: validData.portOfLoading || null,
          deadline: new Date(validData.deadline),
        },
      });

      await tx.orderLineItem.createMany({
        data: validData.lineItems.map(item => orderLine(item, newOrder.id, organization.id)),
      });

      await tx.orderStage.createMany({
        data: validData.stages.map((s) => ({
          orderId: newOrder.id,
          organizationId: organization.id,
          name: s.name,
          color: s.color,
          sequence: s.sequence,
          isFinal: s.isFinal,
          isCustom: s.isCustom,
          stageTemplateId: s.stageTemplateId ?? null,
          description: s.description ?? null,
        })),
      });

      return newOrder;
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/orders");
    return { success: true, orderId: order.id };
  } catch (error: unknown) {
    console.error("Create Order Error:", error);
    const message = error instanceof Error ? error.message : "Failed to create order.";
    return { error: message };
  }
}

export async function getOrders() {
  const context = await getOrgContext();

  const orders = await prisma.order.findMany({
    where: orderScope(context),
    orderBy: { createdAt: "desc" },
    include: {
      lineItems: {
        where: { deletedAt: null },
        include: {
          stageProgress: true,
        },
      },
    },
  });

  return orders;
}

export async function getOrderById(orderId: string) {
  const context = await getOrgContextWithRole();
  const { organization, role } = context;

  const [order, rule] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId, ...orderScope(context) },
      include: {
        stages: {
          orderBy: { sequence: "asc" },
        },
        lineItems: {
          where: { deletedAt: null },
          include: {
            stageProgress: {
              include: { orderStage: true, loggedBy: { select: { firstName: true, lastName: true } } },
              orderBy: { loggedAt: "desc" },
            },
          },
        },
        documents: {
          orderBy: { uploadedAt: "desc" },
        },
        buyerAccess: true,
      },
    }),
    role !== "OWNER"
      ? prisma.orderVisibilityRule.findUnique({
          where: {
            orderId_role: {
              orderId,
              role,
            },
          },
        })
      : null,
  ]);

  if (!order) {
    return { error: "Order not found." };
  }

  if (order.organizationId !== organization.id) {
    console.warn(
      `Cross-org access attempt: user tried to access order ${orderId} belonging to org ${order.organizationId}`
    );
    return { error: "Order not found." };
  }

  if (order.deletedAt !== null) {
    return { error: "Order not found." };
  }

  const filteredOrder = await applyVisibilityFiltering(order, rule, role);
  return { order: filteredOrder };
}

export async function updateOrder(data: UpdateOrderPayload) {
  const context = await getOrgContext();
  const { organization } = context;

  const validation = updateOrderSchema.safeParse(data);
  if (!validation.success) {
    return { error: validation.error.issues[0].message };
  }

  const validData = validation.data;

  const order = await prisma.order.findUnique({
    where: { id: validData.orderId, ...orderScope(context) },
    include: { lineItems: { include: { stageProgress: true } } },
  });

  if (!order || order.organizationId !== organization.id || order.deletedAt !== null) {
    return { error: "Order not found." };
  }

  const locked = await shipmentsReady();
  const hasProgress = order.lineItems.some((item) => item.stageProgress.length > 0);

  const oldValues = {
    buyerName: order.buyerName,
    buyerRepresentative: order.buyerRepresentative,
    poNumber: order.poNumber,
    proformaInvoiceNo: order.proformaInvoiceNo,
    paymentTerms: order.paymentTerms,
    incoterms: order.incoterms,
    portOfLoading: order.portOfLoading,
    deadline: order.deadline,
  };

  try {
    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id, ...orderScope(context), ...(locked ? { shipment: null } : {}) },
        data: {
          buyerName: validData.buyerName,
          buyerRepresentative: validData.buyerRepresentative || null,
          poNumber: validData.poNumber || null,
          proformaInvoiceNo: validData.proformaInvoiceNo || null,
          paymentTerms: validData.paymentTerms || null,
          incoterms: validData.incoterms || null,
          portOfLoading: validData.portOfLoading || null,
          deadline: new Date(validData.deadline),
        },
      });

      if (!hasProgress) {
        await tx.orderLineItem.deleteMany({
          where: { orderId: order.id },
        });

        await tx.orderLineItem.createMany({
          data: validData.lineItems.map(item => orderLine(item, order.id, organization.id)),
        });
      }
    });

    const newDeadline = new Date(validData.deadline);
    const changedFields: Array<{ field: string; from: string; to: string }> = [];

    const fmt = (d: Date) => d.toLocaleDateString("en-US", { dateStyle: "medium" });
    const str = (v: string | null | undefined) => v ?? "(none)";

    if (oldValues.buyerName !== validData.buyerName)
      changedFields.push({ field: "Buyer Company", from: str(oldValues.buyerName), to: str(validData.buyerName) });
    if (str(oldValues.buyerRepresentative) !== str(validData.buyerRepresentative || null))
      changedFields.push({ field: "Buyer Representative", from: str(oldValues.buyerRepresentative), to: str(validData.buyerRepresentative || null) });
    if (str(oldValues.paymentTerms) !== str(validData.paymentTerms || null))
      changedFields.push({ field: "Payment Terms", from: str(oldValues.paymentTerms), to: str(validData.paymentTerms || null) });
    if (str(oldValues.incoterms) !== str(validData.incoterms || null))
      changedFields.push({ field: "Incoterms", from: str(oldValues.incoterms), to: str(validData.incoterms || null) });
    if (str(oldValues.portOfLoading) !== str(validData.portOfLoading || null))
      changedFields.push({ field: "Port of Loading", from: str(oldValues.portOfLoading), to: str(validData.portOfLoading || null) });
    if (oldValues.deadline.toDateString() !== newDeadline.toDateString())
      changedFields.push({ field: "Delivery Deadline", from: fmt(oldValues.deadline), to: fmt(newDeadline) });

    if (changedFields.length > 0) {
      await notifyBuyersOfOrderUpdate(
        order.id,
        changedFields.map((cf) => cf.field)
      ).catch(console.error);
    }

    revalidatePath("/dashboard/orders");
    revalidatePath(`/dashboard/orders/${order.id}`);
    return { success: true };
  } catch (error: unknown) {
    console.error("Update Order Error:", error);
    const message = error instanceof Error ? error.message : "Failed to update order.";
    return { error: message };
  }
}

export async function deleteOrder(orderId: string) {
  const { userId, organization } = await getOrgContext();

  const membership = await prisma.orgMembership.findUnique({
    where: {
      userId_organizationId: {
        userId,
        organizationId: organization.id,
      },
    },
  });

  if (membership?.role !== "OWNER") {
    return { error: "Only the organization owner can delete orders." };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId, organizationId: organization.id, ...(await shipmentsReady() ? { shipment: null } : {}) },
        data: { deletedAt: new Date() },
      });
      await tx.orderLineItem.updateMany({
        where: { orderId, organizationId: organization.id },
        data: { deletedAt: new Date() },
      });
    });

    revalidatePath("/dashboard/orders");
    return { success: true };
  } catch (error: unknown) {
    console.error("Delete Order Error:", error);
    return { error: "Failed to delete order." };
  }
}

export async function assignOrder(orderId: string, assignee: string | null, previous: string | null) {
  const { organization, role, teamsEnabled } = await getOrgContext();
  if (teamsEnabled) return { error: "Assign this order from Teams & work." };
  if (role !== "OWNER") return { error: "Only the office owner can assign orders." };
  if (!z.string().min(1).safeParse(orderId).success ||
      !z.array(z.string().min(1).nullable()).safeParse([assignee, previous]).success) {
    return { error: "Invalid assignment." };
  }
  if (!(await getSubscriptionAccess(organization.id, organization.subscription)).canAccess) {
    return { error: "An active subscription is required." };
  }
  const updated = await prisma.$transaction(async tx => {
    if (assignee && !await tx.orgMembership.findFirst({
      where: { userId: assignee, organizationId: organization.id, role: "MARKETING_DEPARTMENT",
        deletedAt: null, user: { deletedAt: null } },
      select: { id: true },
    })) return false;
    const result = await tx.order.updateMany({
      where: { id: orderId, organizationId: organization.id, deletedAt: null, merchandiserUserId: previous },
      data: { merchandiserUserId: assignee },
    });
    return result.count === 1;
  }, { isolationLevel: "Serializable" });
  if (!updated) return { error: "Assignment unavailable or changed. Refresh and try again." };
  revalidatePath("/dashboard", "layout");
  return { success: true };
}
