import { prisma } from "@/lib/prisma";

export async function logActivity({
  orgId,
  userId,
  action,
  orderId,
}: {
  orgId: string;
  userId: string;
  action: string;
  orderId?: string;
}) {
  try {
    const user = await prisma.user.findUnique({
      where: { clerkUserId: userId },
      include: {
        memberships: {
          where: { organizationId: orgId },
        },
      },
    });

    let userName = user?.firstName || "Unknown User";
    if (user?.lastName) userName += ` ${user.lastName}`;

    const membership = user?.memberships[0];
    let rolePrefix = "";
    if (membership) {
      if (membership.role === "PRODUCTION_DEPARTMENT") rolePrefix = "Production Depart ";
      if (membership.role === "MARKETING_DEPARTMENT") rolePrefix = "Marketing Depart ";
      if (membership.role === "OWNER") rolePrefix = "Owner ";
    }

    const recipient = `${rolePrefix}${userName}`.trim();

    await prisma.notificationLog.create({
      data: {
        organizationId: orgId,
        orderId: orderId || null,
        channel: "activity", // Use channel to distinguish from emails
        recipient, // We'll store the actor's name here to match requirement
        eventType: "ACTIVITY_LOG",
        subject: action, // The action text
        success: true,
      },
    });
  } catch (error) {
    console.error("Failed to log activity:", error);
  }
}
