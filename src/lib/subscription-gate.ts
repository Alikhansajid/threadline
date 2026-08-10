import { prisma } from "./prisma";
import { PlanTier, SubscriptionStatus } from "@prisma/client";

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

export async function getSubscriptionAccess(
  organizationId: string,
  preFetchedSubscription?: any
): Promise<AccessResult> {
  const subscription = preFetchedSubscription !== undefined
    ? preFetchedSubscription
    : await prisma.subscription.findUnique({
        where: { organizationId },
      });

  if (!subscription) {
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
  const trialDaysLeft = subscription.trialEndsAt
    ? Math.max(0, Math.ceil((subscription.trialEndsAt.getTime() - now.getTime()) / 86400000))
    : null;

  const isTrialing = subscription.status === "TRIALING";
  const trialExpired = isTrialing && subscription.trialEndsAt
    ? subscription.trialEndsAt < now
    : false;

  const isPastDue = subscription.status === "PAST_DUE";
  const pastDueExpired = isPastDue && subscription.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd.getTime() + 7 * 86400000) < now
    : false;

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
