"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { deleteFromR2, getPresignedDownloadUrl } from "@/lib/r2";
import { revalidatePath } from "next/cache";

export type ActionResponse<T = any> = {
  success?: boolean;
  data?: T;
  error?: string;
};

/**
 * Attach a new document (Tech Pack, PO, Report, etc.) to an Order.
 */
export async function uploadOrderDocument({
  orderId,
  fileName,
  r2Key,
}: {
  orderId: string;
  fileName: string;
  r2Key: string;
}): Promise<ActionResponse<{ id: string; fileName: string; r2Key: string; downloadUrl: string }>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const { organization, role } = await getOrgContextWithRole();

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, organizationId: true },
  });

  if (!order || order.organizationId !== organization.id) {
    return { error: "Order not found in your organization." };
  }

  try {
    const document = await prisma.orderDocument.create({
      data: {
        orderId,
        organizationId: organization.id,
        fileName,
        r2Key,
      },
    });

    const downloadUrl = await getPresignedDownloadUrl({
      key: r2Key,
      downloadFileName: fileName,
      expiresIn: 3600,
    });

    revalidatePath(`/dashboard/orders/${orderId}`);
    revalidatePath(`/buyer-portal/orders/${orderId}`);

    return {
      success: true,
      data: {
        id: document.id,
        fileName: document.fileName,
        r2Key: document.r2Key,
        downloadUrl,
      },
    };
  } catch (error: any) {
    console.error("uploadOrderDocument error:", error);
    return { error: error.message || "Failed to link document to order." };
  }
}

/**
 * Delete a document from an order and remove it from Cloudflare R2.
 */
export async function deleteOrderDocument(documentId: string): Promise<ActionResponse<boolean>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  const { organization, role } = await getOrgContextWithRole();

  const document = await prisma.orderDocument.findUnique({
    where: { id: documentId },
  });

  if (!document || document.organizationId !== organization.id) {
    return { error: "Document not found or access denied." };
  }

  try {
    // Delete from Cloudflare R2 bucket
    await deleteFromR2(document.r2Key);

    // Delete record from Database
    await prisma.orderDocument.delete({
      where: { id: documentId },
    });

    revalidatePath(`/dashboard/orders/${document.orderId}`);
    revalidatePath(`/buyer-portal/orders/${document.orderId}`);

    return { success: true, data: true };
  } catch (error: any) {
    console.error("deleteOrderDocument error:", error);
    return { error: error.message || "Failed to delete document." };
  }
}

/**
 * Fetch all documents for an order with signed download URLs.
 */
export async function getOrderDocumentsWithUrls(orderId: string): Promise<ActionResponse<Array<any>>> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }

  try {
    const docs = await prisma.orderDocument.findMany({
      where: { orderId },
      orderBy: { uploadedAt: "desc" },
    });

    const docsWithUrls = await Promise.all(
      docs.map(async (doc) => {
        const downloadUrl = await getPresignedDownloadUrl({
          key: doc.r2Key,
          downloadFileName: doc.fileName,
          expiresIn: 3600,
        });
        return {
          ...doc,
          downloadUrl,
        };
      })
    );

    return { success: true, data: docsWithUrls };
  } catch (error: any) {
    console.error("getOrderDocumentsWithUrls error:", error);
    return { error: error.message || "Failed to retrieve documents." };
  }
}
