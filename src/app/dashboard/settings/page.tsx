import { auth, clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import SettingsClient from "./SettingsClient";

export default async function SettingsPage() {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");
  if (!orgId) redirect("/onboarding");

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!organization) redirect("/onboarding");

  const memberships = await prisma.orgMembership.findMany({
    where: { organizationId: organization.id },
  });
  
  const currentMembership = memberships.find(m => m.clerkUserId === userId);
  const isOwner = currentMembership?.role === "OWNER";

  // We need to fetch email addresses from Clerk
  const clerk = await clerkClient();
  
  // We'll map the memberships and fetch basic user info from clerk
    const mappedMemberships = await Promise.all(
    memberships.map(async (m) => {
      let email = "Unknown";
      let name = "Unknown User";
      try {
        const user = await clerk.users.getUser(m.clerkUserId);
        email = user.emailAddresses[0]?.emailAddress || "Unknown";
        name = `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Unknown User";
      } catch (e) {
        // user might have been deleted in clerk
      }
      return {
        id: m.id,
        clerkUserId: m.clerkUserId,
        role: m.role,
        email,
        name,
        status: "Active"
      };
    })
  );

  let pendingInvitations: any[] = [];
  try {
    const invitations = await clerk.organizations.getOrganizationInvitationList({
      organizationId: orgId,
      status: ["pending"],
    });
    pendingInvitations = invitations.data.map((inv) => ({
      id: inv.id,
      email: inv.emailAddress,
      role: inv.role === "org:admin" ? "OWNER" : "PRODUCTION_MANAGER",
      status: "Pending",
    }));
  } catch (error) {
    console.error("Error fetching pending invitations", error);
  }

  return (
    <div className="max-w-4xl mx-auto w-full space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-[#dbe1ff] tracking-tight">Settings</h2>
        <p className="text-[#d5c0d6] mt-1">
          Manage your organization profile and team members.
        </p>
      </div>

      <SettingsClient 
        organization={organization}
        memberships={mappedMemberships}
        pendingInvitations={pendingInvitations}
        isOwner={isOwner}
        currentUserId={userId}
      />
    </div>
  );
}
