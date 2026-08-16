import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import SettingsClient from "./SettingsClient";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  if (!session.user.organizationId) redirect("/invite-check");

  const [organization, currentUser, memberships] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: session.user.organizationId },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
    }),
    prisma.orgMembership.findMany({
      where: { organizationId: session.user.organizationId, deletedAt: null },
      include: { user: true },
    }),
  ]);

  if (!organization || !currentUser) redirect("/invite-check");

  const currentMembership = memberships.find((m) => m.userId === session.user.id);
  const isOwner = currentMembership?.role === "OWNER";

  const mappedMemberships = memberships.map((m) => ({
    id: m.id,
    userId: m.userId,
    role: m.role,
    email: m.user.email,
    name: `${m.user.firstName || ""} ${m.user.lastName || ""}`.trim() || m.user.email,
    imageUrl: m.user.imageUrl,
    createdAt: m.createdAt.toISOString(),
  }));

  const teamInvites = await prisma.teamInvite.findMany({
    where: {
      organizationId: organization.id,
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  const activeEmails = mappedMemberships.map((m) => m.email.toLowerCase());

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
          Manage your account profile, organization settings, and team members.
        </p>
      </div>

      <SettingsClient
        currentUser={currentUser}
        organization={organization}
        memberships={mappedMemberships}
        pendingInvitations={pendingInvitations}
        isOwner={isOwner}
        currentUserId={session.user.id}
      />
    </div>
  );
}
