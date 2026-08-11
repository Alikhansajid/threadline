"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { OrgRole } from "@prisma/client";
import { MASTER_STAGE_LIBRARY } from "@/lib/default-stages";
import { z } from "zod";
import { redirect } from "next/navigation";
import { acceptBuyerInvite } from "@/app/actions/buyer";

const onboardingSchema = z.object({
  name: z.string().min(2, "Factory/Organization name must be at least 2 characters"),
  location: z.string().min(2, "Location must be at least 2 characters"),
  productType: z.string().min(2, "Product type must be at least 2 characters (e.g., Knitwear, Woven)"),
});

const buyerProfileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  companyName: z.string().min(1, "Company / Brand name is required"),
  country: z.string().min(1, "Country is required"),
});

/**
 * Check if the current user already owns an organization, has a buyer profile, OR has a pending invite.
 * Returns all memberships for multi-org users so the caller can determine which org to activate.
 */
export async function getExistingOrganization(): Promise<{
  orgId?: string;
  isBuyer?: boolean;
  hasPendingInvite?: boolean;
  memberships?: { clerkOrgId: string; orgName: string; role: string }[];
} | null> {
  const { userId } = await auth();
  if (!userId) return null;

  // Check if they are a buyer
  const buyerProfile = await prisma.buyerProfile.findUnique({
    where: { clerkUserId: userId },
  });
  if (buyerProfile) {
    return { isBuyer: true };
  }

  // Check factory org memberships (all of them for multi-org support)
  const memberships = await prisma.orgMembership.findMany({
    where: { clerkUserId: userId, deletedAt: null },
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });

  if (memberships.length > 0) {
    return {
      orgId: memberships[0].organization.clerkOrgId,
      memberships: memberships.map((m) => ({
        clerkOrgId: m.organization.clerkOrgId,
        orgName: m.organization.name,
        role: m.role,
      })),
    };
  }

  // Check for a pending invite by Clerk user email
  const clerk = await clerkClient();
  try {
    const clerkUser = await clerk.users.getUser(userId);
    const userEmail = clerkUser.emailAddresses[0]?.emailAddress?.toLowerCase();
    if (userEmail) {
      const pendingInvite = await prisma.teamInvite.findFirst({
        where: {
          invitedEmail: userEmail,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
      });
      if (pendingInvite) {
        return { hasPendingInvite: true };
      }
    }
  } catch (e) {
    console.error("Failed to check pending invite:", e);
  }

  return null;
}

export async function createOrganizationAction(formData: FormData) {
  const { userId } = await auth();
  if (!userId) {
    throw new Error("Unauthorized");
  }

  // Prevent duplicate factory creation — a user can only OWN one factory
  // (but they can be a PRODUCTION_DEPARTMENT at other factories simultaneously)
  const existingOwnership = await prisma.orgMembership.findFirst({
    where: { clerkUserId: userId, role: "OWNER", deletedAt: null },
    include: { organization: true },
  });

  if (existingOwnership) {
    return { success: true, orgId: existingOwnership.organization.clerkOrgId };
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
          plan: "PRO",
          status: "TRIALING",
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days trial
        },
      });

      // Seed default stage templates library
      await tx.stageTemplate.createMany({
        data: MASTER_STAGE_LIBRARY.map((s) => ({
          ...s,
          organizationId: dbOrg.id,
          isSystemDefault: true,
        })),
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

export async function createBuyerProfileAction(data: {
  firstName: string;
  lastName: string;
  companyName: string;
  country: string;
}) {
  const { userId } = await auth();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const validation = buyerProfileSchema.safeParse(data);
  if (!validation.success) {
    return { error: validation.error.issues[0].message };
  }

  try {
    const clerk = await clerkClient();
    const clerkUser = await clerk.users.getUser(userId);
    const userEmail = clerkUser.emailAddresses[0]?.emailAddress ?? "";

    await prisma.buyerProfile.upsert({
      where: { clerkUserId: userId },
      create: {
        clerkUserId: userId,
        email: userEmail,
        firstName: data.firstName,
        lastName: data.lastName,
        companyName: data.companyName,
        country: data.country,
      },
      update: {
        firstName: data.firstName,
        lastName: data.lastName,
        companyName: data.companyName,
        country: data.country,
      },
    });

    // Auto-accept any pending TeamInvite with role BUYER for this email
    const emailLower = userEmail.toLowerCase();
    if (emailLower) {
      const pendingInvites = await prisma.teamInvite.findMany({
        where: {
          invitedEmail: emailLower,
          role: OrgRole.BUYER,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
      });

      for (const invite of pendingInvites) {
        await acceptBuyerInvite(invite.id, userId, emailLower);
      }
    }

    return { success: true };
  } catch (error: any) {
    console.error("Buyer profile creation error:", error);
    return { error: error.message || "Failed to create buyer profile." };
  }
}
