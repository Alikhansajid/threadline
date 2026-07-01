import { prisma } from "./prisma";

export async function getSubscriptionAccess(organizationId: string) {
  const subscription = await prisma.subscription.findUnique({
    where: { organizationId },
  });

  if (!subscription) {
    // Default to trialing if no record found (though one should be created during onboarding)
    return {
      canAccess: true,
      status: "TRIALING",
      trialDaysLeft: 14,
      isTrialing: true,
      isPastDue: false,
      isCanceled: false,
    };
  }

  const now = new Date();
  const isTrialing = subscription.status === "TRIALING";
  const isPastDue = subscription.status === "PAST_DUE";
  const isCanceled = subscription.status === "CANCELED";
  const isActive = subscription.status === "ACTIVE";

  let trialDaysLeft = 0;
  if (isTrialing && subscription.trialEndsAt) {
    trialDaysLeft = Math.ceil((subscription.trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  }

  // Access rules
  // TRIALING + trialEndsAt > now -> access
  // TRIALING + trialEndsAt < now -> no access (redirect to billing)
  // ACTIVE -> access
  // PAST_DUE -> access (with warning banner)
  // CANCELED -> no access (redirect to billing)
  
  let canAccess = false;
  
  if (isActive || isPastDue) {
    canAccess = true;
  } else if (isTrialing) {
    canAccess = trialDaysLeft > 0;
  }

  return {
    canAccess,
    status: subscription.status,
    trialDaysLeft,
    isTrialing,
    isPastDue,
    isCanceled,
  };
}
