import { prisma } from "./prisma";
import { PlanTier, SubscriptionStatus } from "@prisma/client";

export type AccessResult = {
  canAccess: boolean;
  plan: PlanTier | null;
  status: SubscriptionStatus;
  trialDaysLeft: number | null;
  isTrialing: boolean;
  isPastDue: boolean;
  isCanceled: boolean;
  isExpired: boolean;
  reason: "trial_expired" | "payment_failed" | "canceled" | null;
};

export async function getSubscriptionAccess(organizationId: string): Promise<AccessResult> {
  const subscription = await prisma.subscription.findUnique({
    where: { organizationId },
  });

  const now = new Date();

  // If no subscription record exists, default to a trialing state (should normally be created during onboarding)
  if (!subscription) {
    return {
      canAccess: true,
      plan: "STARTER",
      status: "TRIALING",
      trialDaysLeft: 14,
      isTrialing: true,
      isPastDue: false,
      isCanceled: false,
      isExpired: false,
      reason: null,
    };
  }

  const isTrialing = subscription.status === "TRIALING";
  const isPastDue = subscription.status === "PAST_DUE";
  const isCanceled = subscription.status === "CANCELED";
  const isActive = subscription.status === "ACTIVE";

  let trialDaysLeft = null;
  let isExpired = false;
  let canAccess = false;
  let reason: AccessResult["reason"] = null;

  if (isTrialing && subscription.trialEndsAt) {
    trialDaysLeft = Math.ceil((subscription.trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    isExpired = trialDaysLeft <= 0;
  }

  if (isActive) {
    canAccess = true;
  } else if (isTrialing) {
    if (isExpired) {
      canAccess = false;
      reason = "trial_expired";
    } else {
      canAccess = true;
    }
  } else if (isPastDue) {
    const isHardLocked = subscription.currentPeriodEnd 
      ? new Date(subscription.currentPeriodEnd.getTime() + 7 * 24 * 60 * 60 * 1000) < now 
      : false;
    
    if (isHardLocked) {
      canAccess = false;
      reason = "payment_failed";
    } else {
      canAccess = true; // Grace period
    }
  } else if (isCanceled) {
    canAccess = false;
    reason = "canceled";
  }

  return {
    canAccess,
    plan: subscription.plan,
    status: subscription.status,
    trialDaysLeft,
    isTrialing,
    isPastDue,
    isCanceled,
    isExpired,
    reason,
  };
}
