"use server";

import { prisma } from "@/lib/prisma";

/**
 * Increments the buyer view count for an order and updates lastBuyerViewAt.
 * Called from the buyer portal when the buyer views an order.
 */
export async function recordBuyerView(orderId: string) {
  if (!orderId) return;

  try {
    await prisma.order.update({
      where: { id: orderId },
      data: {
        buyerViewCount: { increment: 1 },
        lastBuyerViewAt: new Date(),
      },
    });
  } catch {
    // Silently fail — view tracking is non-critical
    console.error(`Failed to record buyer view for order ${orderId}`);
  }
}
