import { prisma } from "./prisma";
import type { PlanTier, SubscriptionStatus, Subscription } from "@prisma/client";
import { unstable_cache } from "next/cache";

// Wrap the DB query in Next.js cache with 60-second TTL
// The cache is invalidated by the LemonSqueezy webhook
const getCachedSubscription = unstable_cache(
  async (organizationId: string) => {
    return await prisma.subscription.findUnique({
      where: { organizationId },
    });
  },
  ["subscription"],
  {
    revalidate: 60,
    tags: ["subscription"],
  }
);

export type AccessResult = {
  canAccess: boolean;
  plan: PlanTier | null;
  status: SubscriptionStatus | null;
  trialDaysLeft: number | null;
  isTrialing: boolean;
  isPastDue: boolean;
  isCanceled: boolean;
  isExpired: boolean;
  reason: "trial_expired" | "payment_failed" | "canceled" | "no_subscription" | null;
};

function graceEnd(start?: number) {
  return start == null ? undefined : start + 3 * 86400000;
}

export async function getSubscriptionAccess(
  organizationId: string,
  preFetchedSubscription?: Pick<Subscription, "organizationId" | "plan" | "status" | "trialEndsAt" | "currentPeriodEnd"> | null
): Promise<AccessResult> {
  const subscription =
    preFetchedSubscription !== undefined
      ? preFetchedSubscription
      : await getCachedSubscription(organizationId);

  if (!subscription || subscription.organizationId !== organizationId) {
    return {
      canAccess: false,
      status: null,
      plan: null,
      trialDaysLeft: null,
      isTrialing: false,
      isPastDue: false,
      isCanceled: false,
      isExpired: false,
      reason: "no_subscription",
    };
  }

  const now = new Date();
  const trialEndsAt = subscription.trialEndsAt ? new Date(subscription.trialEndsAt) : null;
  const currentPeriodEnd = subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd) : null;

  const trialDaysLeft = trialEndsAt && Number.isFinite(trialEndsAt.getTime())
    ? Math.max(0, Math.ceil((trialEndsAt.getTime() - now.getTime()) / 86400000))
    : null;

  const isTrialing = subscription.status === "TRIALING";
  const trialExpired = isTrialing && !(trialEndsAt && trialEndsAt > now);

  const isPastDue = subscription.status === "PAST_DUE";
  const pastDueExpired = isPastDue && !(currentPeriodEnd && (graceEnd(currentPeriodEnd.getTime()) ?? 0) > now.getTime());

  const isCanceled = subscription.status === "CANCELED";

  const canAccess =
    (isTrialing && !trialExpired) ||
    subscription.status === "ACTIVE" ||
    (isPastDue && !pastDueExpired);

  const reason = trialExpired
    ? "trial_expired"
    : pastDueExpired
    ? "payment_failed"
    : isCanceled
    ? "canceled"
    : null;

  return {
    canAccess,
    status: subscription.status,
    plan: subscription.plan,
    trialDaysLeft,
    isTrialing,
    isPastDue,
    isCanceled,
    isExpired: trialExpired || pastDueExpired,
    reason,
  };
}

export type BillingInterval = "monthly" | "yearly";

// A paid period starts on activation or renewal. Never extend it from a record edit.
export function paidPeriodEnd(start: Date, interval: BillingInterval): Date {
  const end = new Date(start.getTime());
  if (interval === "monthly") {
    end.setUTCDate(end.getUTCDate() + 30);
  } else {
    const month = end.getUTCMonth();
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    // A February 29 anniversary falls on the last day of February.
    if (end.getUTCMonth() !== month) end.setUTCDate(0);
  }
  return end;
}

export function billingSummary(
  sub: Pick<Subscription, "status" | "trialEndsAt" | "currentPeriodEnd" | "lemonSqueezyVariantId" | "lemonSqueezySubscriptionId" |
    "currentPeriodStart" | "billingInterval">,
  variants: { monthly?: string; yearly?: string },
  now = Date.now(),
) {
  const id = sub.lemonSqueezyVariantId;
  const stored = sub.billingInterval === "monthly" || sub.billingInterval === "yearly" ? sub.billingInterval : null;
  const interval: BillingInterval | null = !id || variants.monthly === variants.yearly
    ? stored : id === variants.monthly ? "monthly" : id === variants.yearly ? "yearly" : stored;
  const start = sub.status === "ACTIVE" ? sub.currentPeriodStart : null;
  const calculated = start && start.getTime() <= now && interval ? paidPeriodEnd(start, interval) : null;
  const period = (sub.currentPeriodEnd ?? calculated)?.getTime();
  const trial = sub.trialEndsAt?.getTime();
  const active = sub.status === "ACTIVE";
  const overdue = sub.status === "PAST_DUE";
  const trialing = sub.status === "TRIALING";
  const until = trialing ? trial : overdue ? graceEnd(period) : period;
  const future = until != null && until > now;
  const status = active ? "Active" : overdue ? "Payment overdue" :
    trialing ? (future ? "Free trial" : "Trial expired") : "Canceled";
  const label = active ? "Active until" :
    trialing ? (future ? "Trial ends" : "Trial ended") :
    overdue ? (future ? "Grace period ends" : "Grace period ended") : "Access ended";
  const showDate = until != null && Number.isFinite(until) && (active ? future : sub.status !== "CANCELED" || !future);
  return {
    interval, status, active, overdue,
    start: start && start.getTime() <= now && showDate && start.getTime() < until ? start.toISOString() : null,
    manage: active || overdue || (trialing && !!sub.lemonSqueezySubscriptionId),
    dateLabel: showDate ? label : null,
    date: showDate ? new Date(until).toISOString() : null,
    note: active ? (showDate ? "" : "Next renewal date unavailable. Check the customer portal for billing details.") :
      overdue ? (future ? "Update your payment method to keep access." : "Update your payment method to restore access.") :
      trialing ? (future ? "Your office is on a free trial." : "A subscription is required to restore access.") :
      "Your office subscription is inactive.",
  };
}
