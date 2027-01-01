import { managesOffice } from "@/lib/team-access";
import { notFound } from "next/navigation";
import { getOrgContext } from "@/lib/auth-helpers";
import { getFactoryInquiryWorkspace } from "@/app/actions/inquiry";
import { prisma } from "@/lib/prisma";
import FactoryInquiryWorkspaceClient from "./FactoryInquiryWorkspaceClient";

export default async function FactoryInquiryWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await getOrgContext();
  const { organization } = ctx;
  const { id } = await params;

  const [workspaceRes, teamMembers, teams] = await Promise.all([
    getFactoryInquiryWorkspace(id),
    prisma.orgMembership.findMany({
      where: { organizationId: organization.id, deletedAt: null, user: { deletedAt: null }, role: { in: ["OWNER","MARKETING_DEPARTMENT"] } },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    }),
    ctx.inquiryTeams ? prisma.officeTeam.findMany({
      where: { organizationId: organization.id, ...(managesOffice(ctx) ? {} : { id: { in: ctx.ledTeamIds } }) },
      select: { id: true, name: true, seats: { select: { userId: true } } },
    }) : [],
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
      key={data.recipientId + data.recipient.status + (data.responses[0]?.updatedAt?.toISOString() ?? "") + (data.recipient.assignedUserId ?? "") + data.teamId}
      teamMembers={data.canAssign ? mappedTeam.filter(m => managesOffice(ctx) || teams.some(t => t.id === data.teamId && t.seats.some(s => s.userId === m.id))) : []}
      teams={data.canAssign ? teams : []}
      teamId={data.teamId}
      management={managesOffice(ctx)}
      existingCostings={data.costingSheets || []}
      existingQuotations={data.quotations || []}
      currentUser={data.currentUser}
    />
  );
}
