import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getOfficeMembership } from "./auth-helpers";
import { getSubscriptionAccess } from "./subscription-gate";

// React clears this memo between server renders. Never store staff permissions in Redis.
export const dashboardAccess = cache(async () => {
  const ctx = await getOfficeMembership().catch((error:unknown)=>{
    if(error instanceof Error && ["Membership not found","Organization not found","No active organization"].includes(error.message))redirect("/invite-check");
    throw error;
  });
  const subAccess = await getSubscriptionAccess(ctx.organization.id, ctx.subscription);
  return {ctx, subAccess};
});

export async function activeDashboard() {
  const {ctx,subAccess} = await dashboardAccess();
  if (!subAccess.canAccess) redirect("/dashboard/billing");
  return ctx;
}
