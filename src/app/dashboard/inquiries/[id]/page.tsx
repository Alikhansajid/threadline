import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { getOrgContext } from "@/lib/auth-helpers";
import { getInquiryById } from "@/app/actions/inquiry";
import { prisma } from "@/lib/prisma";
import FactoryInquiryWorkspaceClient from "./FactoryInquiryWorkspaceClient";

export default async function FactoryInquiryWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { organization, user, role } = await getOrgContext();
  const { id } = await params;

  const [inquiryRes, teamMembers, existingCostings, existingQuotations] = await Promise.all([
    getInquiryById(id),
    prisma.orgMembership.findMany({
      where: { organizationId: organization.id, deletedAt: null },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    }),
    prisma.costingSheet.findMany({
      where: { organizationId: organization.id },
      select: {
        id: true,
        sheetNumber: true,
        styleCode: true,
        styleDescription: true,
        totalCost: true,
        salePriceUSD: true,
        profitPct: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.quotation.findMany({
      where: { organizationId: organization.id },
      select: {
        id: true,
        quotationNumber: true,
        status: true,
        revisions: {
          take: 1,
          orderBy: { revisionNumber: "desc" },
          include: { slabs: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  if (inquiryRes.error || !inquiryRes.data) {
    notFound();
  }

  const mappedTeam = teamMembers.map((m) => ({
    id: m.user.id,
    name: `${m.user.firstName || ""} ${m.user.lastName || ""}`.trim() || m.user.email,
    email: m.user.email,
    role: m.role,
  }));

  return (
    <FactoryInquiryWorkspaceClient
      inquiry={inquiryRes.data}
      teamMembers={mappedTeam}
      existingCostings={existingCostings}
      existingQuotations={existingQuotations}
      currentUser={{
        id: user.id,
        name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.email,
        role,
      }}
    />
  );
}
