import { Resend } from "resend";
import { prisma } from "@/lib/prisma";

const resend = new Resend(process.env.RESEND_API_KEY!);

const FROM = `${process.env.RESEND_FROM_NAME ?? "Threadline"} <${process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev"}>`;

export async function sendEmail({
  to,
  subject,
  html,
  organizationId,
  orderId,
  buyerInviteId,
  eventType,
  attachments,
}: {
  to: string;
  subject: string;
  html: string;
  organizationId: string;
  orderId?: string;
  buyerInviteId?: string;
  eventType: string;
  attachments?: { filename: string; content: Buffer }[];
}): Promise<{ success: boolean; error?: string }> {
  try {
    await resend.emails.send({
      from: FROM,
      to,
      subject,
      html,
      attachments,
    });

    await prisma.notificationLog.create({
      data: {
        organizationId,
        orderId: orderId ?? null,
        buyerInviteId: buyerInviteId ?? null,
        channel: "email",
        recipient: to,
        eventType,
        subject,
        success: true,
      },
    });

    return { success: true };
  } catch (error: any) {
    // Log failures too — never silently swallow email errors
    try {
      await prisma.notificationLog.create({
        data: {
          organizationId,
          orderId: orderId ?? null,
          buyerInviteId: buyerInviteId ?? null,
          channel: "email",
          recipient: to,
          eventType,
          subject,
          success: false,
          errorMessage: error?.message ?? String(error),
        },
      });
    } catch (logErr) {
      console.error("Failed to log email failure:", logErr);
    }

    console.error(`[sendEmail] ${eventType} to ${to} failed:`, error);
    return { success: false, error: error?.message ?? String(error) };
  }
}
