import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { getOrgContext } from "@/lib/auth-helpers";
import { getFactoryInquiryWorkspace } from "@/app/actions/inquiry";
import { prisma } from "@/lib/prisma";
import FactoryInquiryWorkspaceClient from "./FactoryInquiryWorkspaceClient";

export default async function FactoryInquiryWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { organization, user, role } = await getOrgContext();
  const { id } = await params;

  const [workspaceRes, teamMembers] = await Promise.all([
    getFactoryInquiryWorkspace(id),
    prisma.orgMembership.findMany({
      where: { organizationId: organization.id, deletedAt: null },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    }),
  ]);

  if (workspaceRes.error || !workspaceRes.data) {
    notFound();
  }

  const mappedTeam = teamMembers.map((m) => ({
    id: m.user.id,
    name: `${m.user.firstName || ""} ${m.user.lastName || ""}`.trim() || m.user.email,
    email: m.user.email,
    role: m.role,
  }));

  const data = workspaceRes.data;

  return (
    <FactoryInquiryWorkspaceClient
      inquiry={data.inquiry}
      recipientId={data.recipientId}
      recipient={data.recipient}
      responses={data.responses}
      comments={data.comments}
      activityEvents={data.activityEvents}
      teamMembers={mappedTeam}
      existingCostings={data.costingSheets || []}
      existingQuotations={data.quotations || []}
      currentUser={data.currentUser}
    />
  );
}
