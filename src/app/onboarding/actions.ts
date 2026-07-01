"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { OrgRole } from "@prisma/client";
import { z } from "zod";

const onboardingSchema = z.object({
  name: z.string().min(2, "Factory/Organization name must be at least 2 characters"),
  location: z.string().min(2, "Location must be at least 2 characters"),
  productType: z.string().min(2, "Product type must be at least 2 characters (e.g., Knitwear, Woven)"),
});

/**
 * Check if the current user already owns an organization.
 * Returns the Clerk org ID if one exists, so the client can set it active and redirect.
 */
export async function getExistingOrganization(): Promise<{ orgId: string } | null> {
  const { userId } = await auth();
  if (!userId) return null;

  const membership = await prisma.orgMembership.findFirst({
    where: { clerkUserId: userId },
    include: { organization: true },
  });

  if (membership) {
    return { orgId: membership.organization.clerkOrgId };
  }

  return null;
}

export async function createOrganizationAction(formData: FormData) {
  const { userId } = await auth();
  if (!userId) {
    throw new Error("Unauthorized");
  }

  // Prevent duplicate factory creation — one user, one factory
  const existing = await prisma.orgMembership.findFirst({
    where: { clerkUserId: userId },
    include: { organization: true },
  });

  if (existing) {
    return { success: true, orgId: existing.organization.clerkOrgId };
  }

  const name = formData.get("name") as string;
  const location = formData.get("location") as string;
  const productType = formData.get("productType") as string;

  // Validate the inputs
  const validation = onboardingSchema.safeParse({ name, location, productType });
  if (!validation.success) {
    return {
      error: validation.error.issues[0].message,
    };
  }

  try {
    const clerk = await clerkClient();

    // Create the organization in Clerk
    const clerkOrg = await clerk.organizations.createOrganization({
      name: name,
      createdBy: userId,
    });

    // Create the organization and user's membership locally in Postgres
    await prisma.$transaction(async (tx: any) => {
      const dbOrg = await tx.organization.create({
        data: {
          clerkOrgId: clerkOrg.id,
          name: name,
          location: location,
          productType: productType,
        },
      });

      await tx.orgMembership.create({
        data: {
          clerkUserId: userId,
          organizationId: dbOrg.id,
          role: OrgRole.OWNER,
        },
      });

      // Initialize trial subscription for the organization
      await tx.subscription.create({
        data: {
          organizationId: dbOrg.id,
          plan: "STARTER",
          status: "TRIALING",
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days trial
        },
      });
    });

    return { success: true, orgId: clerkOrg.id };
  } catch (error: any) {
    console.error("Onboarding Error:", error);
    return {
      error: error.message || "Failed to complete onboarding. Please try again.",
    };
  }
}
