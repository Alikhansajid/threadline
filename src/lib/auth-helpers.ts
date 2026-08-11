import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { OrgRole } from "@prisma/client";

export async function getOrgContextWithRole() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) throw new Error("Unauthorized");

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
    include: { subscription: true },
  });
  if (!organization) throw new Error("Organization not found");

  const membership = await prisma.orgMembership.findUnique({
    where: {
      clerkUserId_organizationId: {
        clerkUserId: userId,
        organizationId: organization.id,
      },
    },
  });
  if (!membership) throw new Error("Membership not found");

  return {
    userId,
    orgId,
    organization,
    role: membership.role as OrgRole,
    subscription: organization.subscription,
    isOwner: membership.role === "OWNER",
    isProductionDepartment: membership.role === "PRODUCTION_DEPARTMENT",
    isMarketingDepartment: membership.role === "MARKETING_DEPARTMENT",
  };
}
