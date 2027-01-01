"use server";

import { invitationFilter } from "@/lib/invitation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { OrgRole } from "@prisma/client";
import { MASTER_STAGE_LIBRARY } from "@/lib/default-stages";
import { z } from "zod";

const onboardingSchema = z.object({
  name: z.string().trim().max(160).min(2, "Factory/Organization name must be at least 2 characters"),
  location: z.string().trim().max(160).min(2, "Location must be at least 2 characters"),
  productType: z.string().trim().max(160).min(2, "Product type must be at least 2 characters (e.g., Knitwear, Woven)"),
});

const buyerProfileSchema = z.object({
  firstName: z.string().trim().max(160).min(1, "First name is required"),
  lastName: z.string().trim().max(160).min(1, "Last name is required"),
  companyName: z.string().trim().max(160).min(1, "Company / Brand name is required"),
  country: z.string().trim().max(160).min(1, "Country is required"),
});

export async function getExistingOrganization(): Promise<{
  orgId?: string;
  isBuyer?: boolean;
  hasPendingInvite?: boolean;
  memberships?: { organizationId: string; orgName: string; role: string }[];
} | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const userId = session.user.id;

  const buyerProfile = await prisma.buyerProfile.findUnique({
    where: { userId },
  });
  if (buyerProfile) {
    return { isBuyer: true };
  }

  const memberships = await prisma.orgMembership.findMany({
    where: { userId, deletedAt: null },
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });

  if (memberships.length > 0) {
    return {
      orgId: memberships[0].organizationId,
      memberships: memberships.map((m) => ({
        organizationId: m.organizationId,
        orgName: m.organization.name,
        role: m.role,
      })),
    };
  }

  const filter = session.user.email && await invitationFilter(session.user.email);
  if (filter && await prisma.teamInvite.findFirst({ where: filter, select: { id: true } })) {
    return { hasPendingInvite: true };
  }

  return null;
}

export async function createOrganizationAction(formData: FormData) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  const userId = session.user.id;

  const existingOwnership = await prisma.orgMembership.findFirst({
    where: { userId, role: "OWNER", deletedAt: null },
    include: { organization: true },
  });

  if (existingOwnership) {
    return { success: true, orgId: existingOwnership.organizationId };
  }

  const name = formData.get("name") as string;
  const location = formData.get("location") as string;
  const productType = formData.get("productType") as string;

  const validation = onboardingSchema.safeParse({ name, location, productType });
  if (!validation.success) {
    return {
      error: validation.error.issues[0].message,
    };
  }

  try {
    const dbOrg = await prisma.$transaction(async tx => {
      const existing = await tx.orgMembership.findFirst({
        where: { userId, role: "OWNER", deletedAt: null }, select: { organization: true },
      });
      if (existing) return existing.organization;
      const organization = await tx.organization.create({
        data: validation.data,
      });

      await tx.orgMembership.create({
        data: {
          userId,
          organizationId: organization.id,
          role: OrgRole.OWNER,
        },
      });

      await tx.subscription.create({
        data: {
          organizationId: organization.id,
          plan: "PRO",
          status: "TRIALING",
          trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      });

      await tx.stageTemplate.createMany({
        data: MASTER_STAGE_LIBRARY.map((s) => ({
          ...s,
          organizationId: organization.id,
          isSystemDefault: true,
        })),
      });

      return organization;
    }, { isolationLevel: "Serializable" });

    return { success: true, orgId: dbOrg.id };
  } catch (error) {
    console.error("Onboarding Error:", error);
    return {
      error: "Failed to complete onboarding. Please try again.",
    };
  }
}

export async function createBuyerProfileAction(data: {
  firstName: string;
  lastName: string;
  companyName: string;
  country: string;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Unauthorized" };
  }
  const userId = session.user.id;

  const validation = buyerProfileSchema.safeParse(data);
  if (!validation.success) {
    return { error: validation.error.issues[0].message };
  }

  try {
    const userEmail = session.user.email ?? "";

    await prisma.buyerProfile.upsert({
      where: { userId },
      create: {
        userId,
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

    return { success: true };
  } catch (error) {
    console.error("Buyer profile creation error:", error);
    return { error: "Failed to create buyer profile." };
  }
}
