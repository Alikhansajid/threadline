import "server-only";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";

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
  idempotencyKey,
}: {
  to: string;
  subject: string;
  html: string;
  organizationId: string;
  orderId?: string;
  buyerInviteId?: string;
  eventType: string;
  idempotencyKey?: string;
  attachments?: { filename: string; content: Buffer }[];
}): Promise<{ success: boolean; error?: string }> {
  let failure: string | undefined;
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const result = await resend.emails.send({ from: FROM, to, subject, html, attachments }, { idempotencyKey });
    if (result.error || !result.data?.id) failure = "Email provider did not confirm acceptance.";
  } catch {
    failure = "Email service unavailable.";
  }

  try {
    await prisma.notificationLog.create({
      data: {
        organizationId, orderId: orderId ?? null, buyerInviteId: buyerInviteId ?? null,
        channel: "email", recipient: to, eventType, subject, success: !failure, errorMessage: failure,
      },
    });
  } catch {
    // A log outage must not prompt a second delivery of an accepted message.
    console.error("[sendEmail] Could not persist notification outcome.");
  }
  return failure ? { success: false, error: failure } : { success: true };
}
