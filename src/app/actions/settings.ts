"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { getPlanLimits } from "@/lib/plan-limits";
import { getOrgContextWithRole } from "@/lib/auth-helpers";

export async function updateOrganization(data: { name: string; location: string; productType: string }) {
  const { orgId, organization, role } = await getOrgContextWithRole();

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  if (role !== "OWNER") {
    return { error: "Only the organization owner can update settings" };
  }

  try {
    const clerk = await clerkClient();
    
    // Update Clerk org name
    await clerk.organizations.updateOrganization(orgId, {
      name: data.name,
    });

    // Update DB
    await prisma.organization.update({
      where: { id: organization.id },
      data: {
        name: data.name,
        location: data.location,
        productType: data.productType,
      },
    });

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error: any) {
    console.error("Update Org Error:", error);
    return { error: error.message || "Failed to update organization" };
  }
}

export async function removeMember(membershipId: string) {
  const { userId, orgId, organization, role } = await getOrgContextWithRole();

  const subAccess = await getSubscriptionAccess(organization.id);
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  if (role !== "OWNER") {
    return { error: "Only owners can remove members" };
  }

  // Find the target membership
  const targetMembership = await prisma.orgMembership.findUnique({
    where: { id: membershipId },
  });

  if (!targetMembership || targetMembership.organizationId !== organization.id) {
    return { error: "Membership not found" };
  }

  if (targetMembership.clerkUserId === userId) {
    return { error: "You cannot remove yourself" };
  }

  try {
    const clerk = await clerkClient();
    
    // Remove from Clerk
    await clerk.organizations.deleteOrganizationMembership({
      organizationId: orgId,
      userId: targetMembership.clerkUserId,
    });

    // Remove from DB
    await prisma.orgMembership.delete({
      where: { id: membershipId },
    });

    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error: any) {
    console.error("Remove Member Error:", error);
    return { error: error.message || "Failed to remove member" };
  }
}

export async function inviteMember(email: string, role: "OWNER" | "PRODUCTION_MANAGER" = "PRODUCTION_MANAGER") {
  const { userId, orgId, organization, role: currentRole } = await getOrgContextWithRole();

  if (currentRole !== "OWNER") {
    return { error: "Only the organization owner can invite members" };
  }

  const currentUser = await clerkClient().then(c => c.users.getUser(userId));
  const currentUserEmail = currentUser.emailAddresses[0]?.emailAddress;
  if (email.toLowerCase() === currentUserEmail?.toLowerCase()) {
    return { error: "You cannot invite yourself." };
  }

  const subAccess = await getSubscriptionAccess(organization.id);
  
  if (!subAccess.canAccess) {
    return { error: "Your subscription is currently inactive. Please update your billing to perform this action." };
  }

  const limits = getPlanLimits(subAccess.plan || "STARTER");

  if (limits.maxUsers !== Infinity) {
    const memberCount = await prisma.orgMembership.count({
      where: { organizationId: organization.id },
    });

    if (memberCount >= limits.maxUsers) {
      if (subAccess.plan === "STARTER") {
        return { error: `Team member limit reached for Starter plan (${limits.maxUsers} members). Upgrade to Growth for up to 10 members.` };
      } else if (subAccess.plan === "GROWTH") {
        return { error: `Team member limit reached for Growth plan (${limits.maxUsers} members). Upgrade to Scale for unlimited members.` };
      }
      return { error: "Team member limit reached. Upgrade your plan to add more members." };
    }
  }

  try {
    const clerk = await clerkClient();
    await clerk.organizations.createOrganizationInvitation({
      organizationId: orgId,
      emailAddress: email,
      role: role === "OWNER" ? "org:admin" : "org:member",
      inviterUserId: userId,
    });
    return { success: true };
  } catch (error: any) {
    console.error("Invite Member Error:", error);
    return { error: error.message || "Failed to invite member" };
  }
}

export async function revokeInvitation(invitationId: string) {
  const { orgId, role } = await getOrgContextWithRole();

  if (role !== "OWNER") {
    return { error: "Only owners can revoke invitations" };
  }

  try {
    const clerk = await clerkClient();
    await clerk.organizations.revokeOrganizationInvitation({
      organizationId: orgId,
      invitationId,
      requestingUserId: (await auth()).userId!,
    });
    revalidatePath("/dashboard/settings");
    return { success: true };
  } catch (error: any) {
    console.error("Revoke Invitation Error:", error);
    return { error: error.message || "Failed to revoke invitation" };
  }
}
