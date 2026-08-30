/**
 * Email Templates for Threadline Buyer Notification System
 * All templates use inline styles only — email clients strip <style> tags.
 * Brand: dark #081027, white text, purple accent #CC3CFE
 */

// ─── Shared helpers ──────────────────────────────────────────────────────────

function emailWrapper(body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Threadline</title>
</head>
<body style="margin:0;padding:0;background-color:#060e22;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#060e22;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
          ${body}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function header(factoryName: string): string {
  return `<tr>
    <td style="background-color:#0d1635;border-radius:16px 16px 0 0;padding:28px 36px;border-bottom:1px solid rgba(255,255,255,0.06);">
      <table width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td>
            <p style="margin:0 0 4px 0;font-size:10px;font-weight:700;color:#CC3CFE;letter-spacing:3px;text-transform:uppercase;">BUYER PORTAL</p>
            <h1 style="margin:0;font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">Threadline</h1>
          </td>
          <td align="right">
            <p style="margin:0;font-size:11px;color:#7F89AC;">Sent by</p>
            <p style="margin:4px 0 0;font-size:13px;font-weight:700;color:#dbe1ff;">${escapeHtml(factoryName)}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>`;
}

function footer(factoryName: string, note?: string): string {
  return `<tr>
    <td style="background-color:#060e22;padding:24px 36px;border-radius:0 0 16px 16px;">
      <p style="margin:0 0 8px 0;font-size:11px;color:#7F89AC;line-height:1.6;">
        This order portal was shared by <strong style="color:#d5c0d6;">${escapeHtml(factoryName)}</strong>.<br/>
        For questions about your order, contact them directly.
      </p>
      ${note ? `<p style="margin:0;font-size:11px;color:#7F89AC;">${note}</p>` : ""}
      <p style="margin:16px 0 0;font-size:10px;color:#3d4869;text-transform:uppercase;letter-spacing:2px;">Powered by Threadline Textile OS</p>
    </td>
  </tr>`;
}

function ctaButton(label: string, url: string): string {
  return `<table cellpadding="0" cellspacing="0" style="margin:0 auto;">
    <tr>
      <td align="center" style="border-radius:10px;background:linear-gradient(135deg,#CC3CFE,#7133D4);">
        <a href="${url}" target="_blank" style="display:inline-block;padding:14px 32px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;letter-spacing:0.3px;">${label} &rarr;</a>
      </td>
    </tr>
  </table>`;
}

function progressBar(pct: number): string {
  const filled = Math.round(pct);
  return `<table width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;">
    <tr>
      <td style="background-color:#0A1330;border-radius:6px;overflow:hidden;height:8px;" width="100%">
        <table cellpadding="0" cellspacing="0" height="8">
          <tr>
            <td width="${filled}%" style="background:linear-gradient(90deg,#CC3CFE,#7133D4);border-radius:6px;height:8px;max-width:${filled}%;">&nbsp;</td>
            <td width="${100 - filled}%">&nbsp;</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ─── Template 1 — Buyer Invite ────────────────────────────────────────────────

export function buyerInviteEmail(params: {
  buyerName: string;
  factoryName: string;
  poNumber: string;
  portalUrl: string;
  expiresAt: string;
}): { subject: string; html: string } {
  const { buyerName, factoryName, poNumber, portalUrl, expiresAt } = params;

  const subject = `${factoryName} has shared live order tracking for ${poNumber}`;

  const body = emailWrapper(`
    ${header(factoryName)}
    <tr>
      <td style="background-color:#0d1635;padding:36px 36px 28px;">
        <p style="margin:0 0 20px;font-size:15px;color:#d5c0d6;line-height:1.7;">Hi <strong style="color:#ffffff;">${escapeHtml(buyerName)}</strong>,</p>
        <p style="margin:0 0 12px;font-size:15px;color:#d5c0d6;line-height:1.7;">
          <strong style="color:#ffffff;">${escapeHtml(factoryName)}</strong> has given you live access to track your order
          <strong style="color:#CC3CFE;">${escapeHtml(poNumber)}</strong> in real time.
        </p>
        <p style="margin:0 0 32px;font-size:15px;color:#d5c0d6;line-height:1.7;">
          Click the button below to view real-time production progress — <strong style="color:#ffffff;">no account or app needed.</strong>
        </p>
        ${ctaButton("View Order Status", portalUrl)}
      </td>
    </tr>
    <tr>
      <td style="background-color:#081027;padding:20px 36px;border-top:1px solid rgba(255,255,255,0.06);">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="background-color:#0A1330;border-radius:10px;padding:16px 20px;">
              <p style="margin:0 0 4px;font-size:11px;color:#7F89AC;text-transform:uppercase;letter-spacing:1px;font-weight:700;">Portal Access Details</p>
              <p style="margin:0 0 4px;font-size:12px;color:#d5c0d6;">Order: <strong style="color:#dbe1ff;">${escapeHtml(poNumber)}</strong></p>
              <p style="margin:0;font-size:12px;color:#d5c0d6;">Link expires: <strong style="color:#dbe1ff;">${escapeHtml(expiresAt)}</strong></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    ${footer(factoryName, `You're receiving this because ${escapeHtml(factoryName)} shared order tracking with you. Reply to this email to contact the factory.`)}
  `);

  return { subject, html: body };
}

// ─── Template 4 — Invite Resend (same structure, different subject) ───────────

export function inviteResendEmail(params: {
  buyerName: string;
  factoryName: string;
  poNumber: string;
  portalUrl: string;
  expiresAt: string;
}): { subject: string; html: string } {
  const result = buyerInviteEmail(params);
  return {
    ...result,
    subject: `Reminder: Live tracking link for ${params.poNumber} from ${params.factoryName}`,
  };
}

// ─── Template 2 — Progress Update ────────────────────────────────────────────

export function progressUpdateEmail(params: {
  buyerName: string;
  factoryName: string;
  poNumber: string;
  stageName: string;
  unitsCompleted: number;
  totalUnits: number;
  percentComplete: number;
  portalUrl: string;
  stylesSummary: Array<{
    styleName: string;
    totalQty: number;
    stageQty: number;
    pct: number;
  }>;
}): { subject: string; html: string } {
  const {
    buyerName, factoryName, poNumber, stageName, unitsCompleted,
    totalUnits, percentComplete, portalUrl, stylesSummary
  } = params;

  const subject = `Update on ${poNumber} — ${stageName} ${percentComplete}% complete`;

  const styleRows = stylesSummary
    .map(
      (s) => `<tr>
        <td style="padding:8px 12px;font-size:12px;color:#dbe1ff;border-bottom:1px solid rgba(255,255,255,0.04);">${escapeHtml(s.styleName)}</td>
        <td style="padding:8px 12px;font-size:12px;color:#7F89AC;border-bottom:1px solid rgba(255,255,255,0.04);text-align:center;">${s.totalQty.toLocaleString()}</td>
        <td style="padding:8px 12px;font-size:12px;color:#CC3CFE;border-bottom:1px solid rgba(255,255,255,0.04);text-align:center;">${s.stageQty.toLocaleString()}</td>
        <td style="padding:8px 12px;font-size:12px;color:#20C3FC;border-bottom:1px solid rgba(255,255,255,0.04);text-align:center;">${s.pct}%</td>
      </tr>`
    )
    .join("");

  const body = emailWrapper(`
    ${header(factoryName)}
    <tr>
      <td style="background-color:#0d1635;padding:36px 36px 20px;">
        <p style="margin:0 0 20px;font-size:15px;color:#d5c0d6;line-height:1.7;">Hi <strong style="color:#ffffff;">${escapeHtml(buyerName)}</strong>,</p>
        <p style="margin:0 0 24px;font-size:15px;color:#d5c0d6;line-height:1.7;">
          Here's a production update for your order <strong style="color:#CC3CFE;">${escapeHtml(poNumber)}</strong>:
        </p>

        <!-- Progress Summary Box -->
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#081027;border-radius:12px;border:1px solid rgba(204,60,254,0.2);margin-bottom:24px;overflow:hidden;">
          <tr>
            <td style="padding:20px 24px;">
              <p style="margin:0 0 4px;font-size:11px;color:#7F89AC;text-transform:uppercase;letter-spacing:1px;font-weight:700;">Current Stage</p>
              <p style="margin:0 0 16px;font-size:20px;font-weight:800;color:#CC3CFE;">${escapeHtml(stageName.replace(/_/g, " "))}</p>
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <p style="margin:0 0 4px;font-size:12px;color:#7F89AC;">Units completed</p>
                    <p style="margin:0;font-size:18px;font-weight:700;color:#dbe1ff;">${unitsCompleted.toLocaleString()} <span style="font-size:13px;font-weight:400;color:#7F89AC;">/ ${totalUnits.toLocaleString()}</span></p>
                  </td>
                  <td align="right">
                    <p style="margin:0;font-size:28px;font-weight:900;color:#20C3FC;">${percentComplete}%</p>
                  </td>
                </tr>
              </table>
              ${progressBar(percentComplete)}
            </td>
          </tr>
        </table>

        <!-- Styles Table -->
        ${stylesSummary.length > 0 ? `
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#081027;border-radius:10px;overflow:hidden;margin-bottom:28px;">
          <tr style="background-color:#0A1330;">
            <th style="padding:10px 12px;font-size:10px;color:#7F89AC;text-align:left;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Style</th>
            <th style="padding:10px 12px;font-size:10px;color:#7F89AC;text-align:center;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Total Qty</th>
            <th style="padding:10px 12px;font-size:10px;color:#7F89AC;text-align:center;font-weight:700;text-transform:uppercase;letter-spacing:1px;">At Stage</th>
            <th style="padding:10px 12px;font-size:10px;color:#7F89AC;text-align:center;font-weight:700;text-transform:uppercase;letter-spacing:1px;">%</th>
          </tr>
          ${styleRows}
        </table>
        ` : ""}

        ${ctaButton("View Full Progress", portalUrl)}
        <p style="margin:24px 0 0;font-size:11px;color:#7F89AC;text-align:center;">Or copy this link: <a href="${portalUrl}" style="color:#CC3CFE;">${portalUrl}</a></p>
      </td>
    </tr>
    ${footer(factoryName)}
  `);

  return { subject, html: body };
}

// ─── Template 3 — Order Updated ──────────────────────────────────────────────

export function orderUpdatedEmail(params: {
  buyerName: string;
  factoryName: string;
  poNumber: string;
  changedFields: Array<{ field: string; from: string; to: string }>;
  portalUrl: string;
}): { subject: string; html: string } {
  const { buyerName, factoryName, poNumber, changedFields, portalUrl } = params;

  const subject = `Order ${poNumber} has been updated by ${factoryName}`;

  const changedRows = changedFields
    .map(
      (c) => `<tr>
        <td style="padding:10px 16px;font-size:12px;font-weight:600;color:#d5c0d6;border-bottom:1px solid rgba(255,255,255,0.04);width:40%;">${escapeHtml(c.field)}</td>
        <td style="padding:10px 16px;font-size:12px;color:#7F89AC;border-bottom:1px solid rgba(255,255,255,0.04);text-decoration:line-through;">${escapeHtml(c.from)}</td>
        <td style="padding:10px 16px;font-size:12px;color:#CC3CFE;border-bottom:1px solid rgba(255,255,255,0.04);font-weight:700;">${escapeHtml(c.to)}</td>
      </tr>`
    )
    .join("");

  const body = emailWrapper(`
    ${header(factoryName)}
    <tr>
      <td style="background-color:#0d1635;padding:36px 36px 28px;">
        <p style="margin:0 0 20px;font-size:15px;color:#d5c0d6;line-height:1.7;">Hi <strong style="color:#ffffff;">${escapeHtml(buyerName)}</strong>,</p>
        <p style="margin:0 0 24px;font-size:15px;color:#d5c0d6;line-height:1.7;">
          Your order <strong style="color:#CC3CFE;">${escapeHtml(poNumber)}</strong> has been updated by
          <strong style="color:#ffffff;">${escapeHtml(factoryName)}</strong>.
        </p>

        <!-- Changes Table -->
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#081027;border-radius:10px;overflow:hidden;margin-bottom:28px;">
          <tr style="background-color:#0A1330;">
            <th style="padding:10px 16px;font-size:10px;color:#7F89AC;text-align:left;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Field</th>
            <th style="padding:10px 16px;font-size:10px;color:#7F89AC;text-align:left;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Previous</th>
            <th style="padding:10px 16px;font-size:10px;color:#7F89AC;text-align:left;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Updated</th>
          </tr>
          ${changedRows}
        </table>

        ${ctaButton("View Order", portalUrl)}
      </td>
    </tr>
    ${footer(factoryName)}
  `);

  return { subject, html: body };
}

// ─── Template 5 — Team Invite ──────────────────────────────────────────────────

export function teamInviteEmail(params: {
  ownerName: string;
  factoryName: string;
  acceptUrl: string;
}): { subject: string; html: string } {
  const { ownerName, factoryName, acceptUrl } = params;

  const subject = `${ownerName} added you to ${factoryName} on Threadline`;

  const body = emailWrapper(`
    ${header(factoryName)}
    <tr>
      <td style="background-color:#0d1635;padding:36px 36px 28px;">
        <p style="margin:0 0 20px;font-size:15px;color:#d5c0d6;line-height:1.7;">Hi there,</p>
        <p style="margin:0 0 20px;font-size:15px;color:#d5c0d6;line-height:1.7;">
          <strong style="color:#ffffff;">${escapeHtml(ownerName)}</strong> has added you as a Production Manager at <strong style="color:#ffffff;">${escapeHtml(factoryName)}</strong> on Threadline.
        </p>
        <p style="margin:0 0 12px;font-size:14px;color:#d5c0d6;line-height:1.7;">
          As a Production Manager, you can:
        </p>
        <ul style="margin:0 0 24px;padding-left:20px;font-size:14px;color:#dbe1ff;line-height:1.8;">
          <li>✓ Create and track export orders</li>
          <li>✓ Log production progress for each stage</li>
          <li>✓ Manage fabric inventory</li>
        </ul>
        <p style="margin:0 0 20px;font-size:14px;color:#d5c0d6;line-height:1.7;">
          Click below to set up your account and get started:
        </p>
        ${ctaButton(`Join ${escapeHtml(factoryName)} &rarr;`, acceptUrl)}
        <p style="margin:24px 0 0;font-size:12px;color:#7F89AC;text-align:center;">Once you sign up, you'll go directly to the dashboard &mdash; no setup needed.</p>
      </td>
    </tr>
    ${footer(factoryName)}
  `);

  return { subject, html: body };
}

// ─── Template 6 — Payment Success & Formalities Receipt ────────────────────────

export function paymentReceiptEmail(params: {
  userName: string;
  factoryName: string;
  planName: string;
  amount: string;
  period: string;
  dashboardUrl: string;
}): { subject: string; html: string } {
  const { userName, factoryName, planName, amount, period, dashboardUrl } = params;

  const subject = `Payment Confirmed: Threadline Pro Activated for ${factoryName}`;

  const body = emailWrapper(`
    ${header(factoryName)}
    <tr>
      <td style="background-color:#0d1635;padding:36px 36px 28px;">
        <p style="margin:0 0 16px;font-size:15px;color:#d5c0d6;line-height:1.7;">Dear ${escapeHtml(userName)},</p>
        <p style="margin:0 0 20px;font-size:15px;color:#d5c0d6;line-height:1.7;">
          Thank you for your payment. Your subscription to <strong style="color:#ffffff;">${escapeHtml(planName)}</strong> (${escapeHtml(period)}) has been successfully processed and activated for <strong style="color:#ffffff;">${escapeHtml(factoryName)}</strong>.
        </p>

        <div style="background-color:#081027;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:20px;margin:0 0 24px;">
          <table width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;color:#dbe1ff;line-height:1.8;">
            <tr>
              <td style="color:#7F89AC;">Plan:</td>
              <td align="right"><strong>${escapeHtml(planName)}</strong></td>
            </tr>
            <tr>
              <td style="color:#7F89AC;">Billing Cycle:</td>
              <td align="right">${escapeHtml(period)}</td>
            </tr>
            <tr>
              <td style="color:#7F89AC;">Amount Paid:</td>
              <td align="right"><strong style="color:#10b981;font-size:15px;">${escapeHtml(amount)}</strong></td>
            </tr>
            <tr>
              <td style="color:#7F89AC;">Status:</td>
              <td align="right"><span style="background-color:#064e3b;color:#34d399;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:bold;">PAID &amp; VERIFIED</span></td>
            </tr>
            <tr>
              <td style="color:#7F89AC;">Merchant:</td>
              <td align="right">LemonSqueezy (Merchant of Record)</td>
            </tr>
          </table>
        </div>

        <p style="margin:0 0 12px;font-size:14px;color:#d5c0d6;line-height:1.7;">
          All enterprise features and production formalities are now unlocked:
        </p>
        <ul style="margin:0 0 24px;padding-left:20px;font-size:13px;color:#dbe1ff;line-height:1.8;">
          <li>✓ Unlimited active export orders &amp; line items</li>
          <li>✓ Real-time buyer tracking portal links &amp; notifications</li>
          <li>✓ Commercial Invoicing, BOM &amp; Costing engine</li>
          <li>✓ Fabric inventory management &amp; automated stock alerts</li>
          <li>✓ Full multi-role team permissions &amp; audit trail</li>
        </ul>

        ${ctaButton("Open Production Dashboard &rarr;", dashboardUrl)}

        <p style="margin:24px 0 0;font-size:12px;color:#7F89AC;text-align:center;line-height:1.6;">
          Your official tax invoice is available in your billing portal. You may cancel or manage your billing settings anytime from your dashboard.
        </p>
      </td>
    </tr>
    ${footer(factoryName)}
  `);

  return { subject, html: body };
}


