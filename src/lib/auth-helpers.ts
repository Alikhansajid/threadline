import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { OrgRole } from "@prisma/client";

export async function getOrgContext() {
  const session = await auth();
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
      },
    }),
  ]);

  if (!organization) throw new Error("Organization not found");
  if (!membership) throw new Error("Membership not found");

  return {
    userId: session.user.id,
    user: session.user,
    organization,
    role: membership.role as OrgRole,
    subscription: organization.subscription,
    isOwner: membership.role === "OWNER",
    isProductionDepartment: membership.role === "PRODUCTION_DEPARTMENT",
    isMarketingDepartment: membership.role === "MARKETING_DEPARTMENT",
  };
}

export async function getOrgContextWithRole() {
  return getOrgContext();
}

export async function requireOwner() {
  const ctx = await getOrgContext();
  if (!ctx.isOwner) throw new Error("Owner role required");
  return ctx;
}
