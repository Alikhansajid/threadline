"use server";
import { logActivity } from "@/lib/activity";
import { auth } from "@clerk/nextjs/server";

export async function logClientActivity(orgId: string, action: string, orderId?: string) {
  const { userId } = await auth();
  if (userId) {
    await logActivity({ orgId, userId, action, orderId });
  }
}
