"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * Increments the buyer view count for an order and updates lastBuyerViewAt.
 * Called from the buyer portal when the buyer views an order.
 */
export async function recordBuyerView(orderIds: string[]) {
  const buyerUserId = (await auth())?.user?.id;
  if (!Array.isArray(orderIds)||orderIds.length>10||!orderIds.every(id=>typeof id==='string')|| !buyerUserId) return;

  try {
    await prisma.order.updateMany({
      where: { id: {in:orderIds}, deletedAt: null, buyerAccess: { some: { buyerUserId, status: "ACCEPTED" } } },
      data: {
        buyerViewCount: { increment: 1 },
        lastBuyerViewAt: new Date(),
      },
    });
  } catch {
    // Silently fail — view tracking is non-critical
    console.error(`Failed to record buyer view`);
  }
}
