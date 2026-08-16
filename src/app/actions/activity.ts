"use server";
import { logActivity } from "@/lib/activity";
import { auth } from "@/auth";

export async function logClientActivity(orgId: string, action: string, orderId?: string) {
  const session = await auth();
  if (session?.user?.id) {
    await logActivity({ orgId, userId: session.user.id, action, orderId });
  }
}
