import { redirect } from "next/navigation";
import { staffAuthority, teamsAvailable, inquiryTeamsAvailable, ownershipAvailable } from "@/lib/team-store";
import { getSubscriptionAccess } from "./subscription-gate";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { OrgRole } from "@prisma/client";
import { cache } from "react";

// Only share within the current server render, never across users or requests.
export const currentSession = cache(async () => auth());

// General office actions cannot serve a production account.
export async function getOrgContext() {
  const ctx = await getOfficeMembership();
  const access = await getSubscriptionAccess(ctx.organization.id, ctx.subscription);
  if (!access.canAccess) redirect("/dashboard/billing");
  return ctx;
}

// Billing recovery and the surrounding layout must work after expiry.
export async function getOfficeMembership() {
  const ctx = await getStaffContext();
  if (ctx.isProductionDepartment) redirect("/production");
  return ctx;
}

export const getStaffContext = cache(async () => {
  const session = await currentSession();
  if (!session?.user?.id) throw new Error("Unauthorized");
  if (!session.user.organizationId) throw new Error("No organization");

  const [organization, membership] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: session.user.organizationId },
      include: { subscription: true },
    }),
    prisma.orgMembership.findFirst({
      where: {
        userId: session.user.id,
        organizationId: session.user.organizationId,
        deletedAt: null,
        user: { deletedAt: null },
      },
    }),
  ]);

  if (!organization) throw new Error("Organization not found");
  if (!membership || membership.role === "BUYER") throw new Error("Membership not found");

  const teamsEnabled = membership.role !== "PRODUCTION_DEPARTMENT" && await teamsAvailable();
  const [authority, inquiryTeams, ownershipEnabled] = teamsEnabled
    ? await Promise.all([staffAuthority(prisma, organization.id, session.user.id), inquiryTeamsAvailable(), ownershipAvailable()])
    : [null, false, false] as const;
  if (teamsEnabled && (!authority || authority.role !== membership.role)) throw new Error("Membership changed");
  return {
    teamsEnabled, inquiryTeams, ownershipEnabled,
    title: authority?.title,
    ledTeamIds: authority?.ledTeamIds ?? [],
    teamIds: authority?.teamIds ?? [],
    userId: session.user.id,
    user: session.user,
    organization,
    role: membership.role as OrgRole,
    subscription: organization.subscription,
    isOwner: membership.role === "OWNER",
    isProductionDepartment: membership.role === "PRODUCTION_DEPARTMENT",
    isMarketingDepartment: membership.role === "MARKETING_DEPARTMENT",
  };
});

export async function getOrgContextWithRole() {
  return getOrgContext();
}

export async function requireOwner() {
  const ctx = await getOrgContext();
  if (!ctx.isOwner) throw new Error("Owner role required");
  return ctx;
}
