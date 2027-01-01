import { z } from "zod";
import type { SubscriptionStatus } from "@prisma/client";

const id = z.union([z.number().int().positive(), z.string().regex(/^[1-9]\d*$/)]).transform(String);
const timestamp = z.iso.datetime({ offset: true }).nullish();
const subscription = z.object({
  id, type: z.literal("subscriptions"),
  attributes: z.object({
    store_id: id, variant_id: id, customer_id: id, status: z.string(), test_mode: z.boolean(),
    trial_ends_at: timestamp, renews_at: timestamp, ends_at: timestamp, updated_at: z.iso.datetime({ offset: true }),
  }),
});

const statuses = new Map<string, SubscriptionStatus>([
  ["active", "ACTIVE"], ["on_trial", "TRIALING"], ["past_due", "PAST_DUE"],
  ["paused", "CANCELED"], ["unpaid", "CANCELED"], ["cancelled", "CANCELED"], ["expired", "CANCELED"],
]);

export function billingState(raw: unknown, expected: {
  id: string; store?: string; monthly?: string; yearly?: string; test: boolean;
}) {
  const result = subscription.safeParse(raw);
  if (!result.success || result.data.id !== expected.id) return null;
  const a = result.data.attributes;
  const status = statuses.get(a.status);
  if (!status || a.store_id !== expected.store || a.test_mode !== expected.test ||
      ![expected.monthly, expected.yearly].includes(a.variant_id)) return null;
  if (status === "TRIALING" && !a.trial_ends_at) return null;
  const end = a.renews_at ?? a.ends_at;
  return {
    billingInterval: a.variant_id === expected.yearly ? "yearly" as const : "monthly" as const,
    status, plan: "PRO" as const, lemonSqueezyCustomerId: a.customer_id,
    lemonSqueezySubscriptionId: result.data.id, lemonSqueezyVariantId: a.variant_id,
    trialEndsAt: status === "TRIALING" && a.trial_ends_at ? new Date(a.trial_ends_at) : null,
    currentPeriodEnd: status === "PAST_DUE" ? new Date(a.updated_at) : end ? new Date(end) : null,
  };
}

export const billingEnvelope = z.object({
  meta: z.object({
    event_name: z.string(), custom_data: z.object({ organization_id: z.string().trim().min(1).max(128) }),
  }),
  data: z.object({ id, type: z.string(), attributes: z.object({
    customer_id: id, subscription_id: id.optional(), status: z.string(),
    created_at: timestamp, billing_reason: z.string().optional(),
    total_formatted: z.string().trim().min(1).max(80).optional(),
  }) }),
});
