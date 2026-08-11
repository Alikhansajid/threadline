import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });

  if (!organization) {
    return NextResponse.json({ error: "Organization not found" }, { status: 404 });
  }

  // Upsert user and membership
  const membership = await prisma.orgMembership.upsert({
    where: {
      clerkUserId_organizationId: {
        clerkUserId: userId,
        organizationId: organization.id,
      },
    },
    create: {
      clerkUserId: userId,
      organizationId: organization.id,
      role: "PRODUCTION_DEPARTMENT",
    },
    update: {},
  });

  return NextResponse.json({ success: true, membership });
}
