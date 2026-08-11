import { auth, clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import SettingsClient from "./SettingsClient";

export default async function SettingsPage() {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");
  if (!orgId) redirect("/invite-check");

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!organization) redirect("/invite-check");

  const memberships = await prisma.orgMembership.findMany({
    where: { organizationId: organization.id, deletedAt: null },
  });

  const currentMembership = memberships.find((m) => m.clerkUserId === userId);
  const isOwner = currentMembership?.role === "OWNER";

  const clerk = await clerkClient();

  // Map active memberships with Clerk user info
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
        createdAt: m.createdAt.toISOString(),
      };
    })
  );

  // Load pending invitations from our DB TeamInvite table
  let teamInvites: any[] = [];
  if ((prisma as any).teamInvite) {
    teamInvites = await (prisma as any).teamInvite.findMany({
      where: {
        organizationId: organization.id,
        status: "PENDING",
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });
  }
  const activeEmails = mappedMemberships.map(m => m.email.toLowerCase());

  const pendingInvitations = teamInvites
    .filter((inv) => !activeEmails.includes(inv.invitedEmail.toLowerCase()))
    .map((inv) => ({
      id: inv.id,
      email: inv.invitedEmail,
      role: inv.role,
      createdAt: inv.createdAt?.toISOString?.() || inv.createdAt,
      expiresAt: inv.expiresAt?.toISOString?.() || inv.expiresAt,
    }));

  return (
    <div className="max-w-4xl mx-auto w-full space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Settings</h2>
        <p className="text-slate-500 mt-1">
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

