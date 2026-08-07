"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { getPlanLimits } from "@/lib/plan-limits";
import { notifyBuyersOfOrderUpdate } from "@/app/actions/buyer";

// ─── Zod Schemas ──────────────────────────────────────────────────────────────

const sizeRowSchema = z.object({
  label: z.string().min(1, "Size label is required"),
  quantity: z.coerce.number().int().min(0, "Quantity must be 0 or more"),
});

const lineItemSchema = z.object({
  itemCode: z.string().min(1, "Item code is required"),
  styleName: z.string().min(1, "Style/product name is required"),
  fabricType: z.string().optional(),
  fabricGsm: z.coerce.number().int().positive().optional().or(z.literal("")),
  color: z.string().optional(),
  printDetails: z.string().optional(),
  unitPrice: z.coerce.number().positive().optional().or(z.literal("")),
  sizes: z
    .array(sizeRowSchema)
    .min(1, "Each style must have at least one size row")
    .refine(
      (sizes) => sizes.some((s) => s.quantity > 0),
      "At least one size must have a quantity greater than 0"
    ),
});

const orderStageSchema = z.object({
  name: z.string().min(1, "Stage name is required"),
  color: z.string().default("#2563EB"),
  sequence: z.number().int(),
  isFinal: z.boolean().default(false),
  isCustom: z.boolean().default(false),
  stageTemplateId: z.string().optional(),
  description: z.string().optional(),
});

const createOrderSchema = z.object({
  buyerName: z.string().min(2, "Buyer company name must be at least 2 characters"),
  buyerRepresentative: z.string().optional(),
  poNumber: z.string().min(1, "PO Number is required"),
  proformaInvoiceNo: z.string().optional(),
  paymentTerms: z.string().optional(),
  incoterms: z.string().optional(),
  portOfLoading: z.string().optional(),
  deadline: z.string().min(1, "Delivery deadline is required"),
  lineItems: z
    .array(lineItemSchema)
    .min(1, "At least one style line item is required"),
  stages: z
    .array(orderStageSchema)
    .min(2, "Please add at least 2 stages to this order's pipeline."),
});

const updateOrderSchema = createOrderSchema.extend({
  orderId: z.string(),
  stages: z.array(orderStageSchema).min(2).optional(),
});

export type SizeRow = z.infer<typeof sizeRowSchema>;
export type LineItemPayload = z.infer<typeof lineItemSchema>;
export type OrderStagePayload = z.infer<typeof orderStageSchema>;
export type CreateOrderPayload = z.infer<typeof createOrderSchema>;
export type UpdateOrderPayload = z.infer<typeof updateOrderSchema>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function getOrgContext() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    throw new Error("Unauthorized: Must be signed in with an active organization.");
  }

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });

  if (!organization) {
    throw new Error("Organization not found in database. Please complete onboarding.");
  }

  // Ensure the user exists in our local cache to prevent foreign key errors
  const localUser = await prisma.user.findUnique({
    where: { clerkUserId: userId }
  });

  if (!localUser) {
    const clerkUser = await currentUser();
    if (clerkUser) {
      await prisma.user.create({
        data: {
          clerkUserId: clerkUser.id,
          email: clerkUser.emailAddresses[0]?.emailAddress || "no-email@example.com",
          firstName: clerkUser.firstName,
          lastName: clerkUser.lastName,
          imageUrl: clerkUser.imageUrl,
        }
      });
    }
  }

  return { userId, orgId, organization };
}

// ─── Actions ──────────────────────────────────────────────────────────────────

export async function createOrder(data: CreateOrderPayload) {
  const { userId, organization } = await getOrgContext();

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

  const limits = getPlanLimits(subAccess.plan || "STARTER");

  if (limits.maxActiveOrders !== Infinity) {
    const activeOrdersCount = await prisma.order.count({
      where: {
        organizationId: organization.id,
        lineItems: {
          some: {
            stageProgress: {
              none: {
                orderStage: {
                  isFinal: true
                }
              },
            },
          },
        },
      },
    });

    if (activeOrdersCount >= limits.maxActiveOrders) {
      return { error: "You have reached the active order limit for your plan. Upgrade to Growth for unlimited orders." };
    }
  }

  try {
    const order = await prisma.$transaction(async (tx) => {
      const newOrder = await tx.order.create({
        data: {
          organizationId: organization.id,
          createdByUserId: userId,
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

      for (const item of validData.lineItems) {
        // Build sizeBreakdown JSON and compute totalQty from sizes array
        const sizeBreakdown: Record<string, number> = {};
        let totalQty = 0;

        for (const sizeRow of item.sizes) {
          const qty = Number(sizeRow.quantity) || 0;
          sizeBreakdown[sizeRow.label.trim()] = qty;
          totalQty += qty;
        }

        await tx.orderLineItem.create({
          data: {
            orderId: newOrder.id,
            organizationId: organization.id,
            itemCode: item.itemCode,
            styleName: item.styleName,
            fabricType: item.fabricType || null,
            fabricGsm: item.fabricGsm ? Number(item.fabricGsm) : null,
            color: item.color || null,
            printDetails: item.printDetails || null,
            unitPrice: item.unitPrice ? Number(item.unitPrice) : null,
            sizeBreakdown,
            totalQty,
          },
        });
      }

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
  const { organization } = await getOrgContext();

  const orders = await prisma.order.findMany({
    where: { organizationId: organization.id, deletedAt: null },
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
  const { organization } = await getOrgContext();

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      lineItems: {
        where: { deletedAt: null },
        include: {
          stageProgress: {
            orderBy: { loggedAt: "desc" },
          },
        },
      },
      documents: {
        orderBy: { uploadedAt: "desc" },
      },
      buyerAccess: true,
    },
  });

  if (!order) {
    return { error: "Order not found." };
  }

  // ── TENANT ISOLATION CHECK ──
  if (order.organizationId !== organization.id) {
    console.warn(
      `Cross-org access attempt: user tried to access order ${orderId} belonging to org ${order.organizationId}`
    );
    return { error: "Order not found." };
  }
  
  if (order.deletedAt !== null) {
    return { error: "Order not found." };
  }

  return { order };
}

export async function updateOrder(data: UpdateOrderPayload) {
  const { organization } = await getOrgContext();

  const validation = updateOrderSchema.safeParse(data);
  if (!validation.success) {
    return { error: validation.error.issues[0].message };
  }

  const validData = validation.data;

  const order = await prisma.order.findUnique({
    where: { id: validData.orderId },
    include: { lineItems: { include: { stageProgress: true } } },
  });

  if (!order || order.organizationId !== organization.id || order.deletedAt !== null) {
    return { error: "Order not found." };
  }

  const hasProgress = order.lineItems.some((item) => item.stageProgress.length > 0);

  // Capture old header values for change-detection before update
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
        where: { id: order.id },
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

        for (const item of validData.lineItems) {
          const sizeBreakdown: Record<string, number> = {};
          let totalQty = 0;

          for (const sizeRow of item.sizes) {
            const qty = Number(sizeRow.quantity) || 0;
            sizeBreakdown[sizeRow.label.trim()] = qty;
            totalQty += qty;
          }

          await tx.orderLineItem.create({
            data: {
              orderId: order.id,
              organizationId: organization.id,
              itemCode: item.itemCode,
              styleName: item.styleName,
              fabricType: item.fabricType || null,
              fabricGsm: item.fabricGsm ? Number(item.fabricGsm) : null,
              color: item.color || null,
              printDetails: item.printDetails || null,
              unitPrice: item.unitPrice ? Number(item.unitPrice) : null,
              sizeBreakdown,
              totalQty,
            },
          });
        }
      }
    });

    // ── Compute changed fields for buyer notification ──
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

    // Fire-and-forget — don't let email failure block the order update response
    if (changedFields.length > 0) {
      notifyBuyersOfOrderUpdate(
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
      clerkUserId_organizationId: {
        clerkUserId: userId,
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
        where: { id: orderId, organizationId: organization.id },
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
