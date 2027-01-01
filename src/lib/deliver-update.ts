import "server-only";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/send-email";

import { opaqueKey } from "./runtime-store";
import type { Update } from "./notification-jobs";

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export async function deliverBuyerUpdate({orderId, kind, detail}: Update, id: string) {
  const recipients = await prisma.orderBuyerAccess.findMany({
    where: { orderId, status: "ACCEPTED", order: {deletedAt: null}, buyer: {user: {deletedAt: null}} },
    select: {
      buyerEmail: true, organizationId: true, buyer: { select: { firstName: true } },
      order: { select: { poNumber: true, buyerName: true, organizationId: true } },
      organization: { select: { name: true } },
    },
  });
  if (!recipients.length) return;
  const recent = await prisma.notificationLog.findMany({
    where: { orderId, eventType: kind, success: true, sentAt: {gt: new Date(Date.now() - 7200000)},
      recipient: {in: recipients.map(r => r.buyerEmail)} },
    select: {recipient: true, organizationId: true},
  });
  const sent = new Set(recent.map(r => r.organizationId + "/" + r.recipient));
  const progress = kind === "PROGRESS_UPDATE";
  let failed = false;
  for (const access of recipients) {
    const key = access.organizationId + "/" + access.buyerEmail;
    if (sent.has(key) || access.organizationId !== access.order.organizationId) continue;
    const po = access.order.poNumber ? "PO #" + access.order.poNumber : access.order.buyerName;
    const result = await sendEmail({
        to: access.buyerEmail, organizationId: access.organizationId, orderId, eventType: kind,
        idempotencyKey: "update-" + opaqueKey(id + "/" + key),
        subject: access.organization.name + (progress ? " updated production progress for " : " updated details for ") + po,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #0f172a;">${progress ? "Production Progress Update" : "Order Update"}</h2>
            <p>Hi ${escapeHtml(access.buyer.firstName || "there")},</p>
            <p><strong>${escapeHtml(access.organization.name)}</strong> ${progress ? "logged production progress" : "updated details"} for order <strong>${escapeHtml(po)}</strong>${escapeHtml(detail)}.</p>
            <p>Log into your Buyer Portal to view updated metrics and stage progress.</p>
            <a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/buyer-portal" style="display: inline-block; background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; margin-top: 16px;">View Order Progress &rarr;</a>
          </div>
        `,
    });
    if (result.success) sent.add(key);
    else failed = true;
  }
  if (failed) throw new Error("Delivery incomplete");
}
