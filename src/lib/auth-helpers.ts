import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

export async function getOrgContextWithRole() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) throw new Error("Unauthorized");

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
    include: { subscription: true },
  });
  if (!organization) throw new Error("Organization not found");

  const membership = await prisma.orgMembership.findUnique({
    where: { clerkUserId_organizationId: { clerkUserId: userId, organizationId: organization.id } },
  });
  if (!membership) throw new Error("Unauthorized");

  return { userId, orgId, organization, role: membership.role, subscription: organization.subscription };
}
