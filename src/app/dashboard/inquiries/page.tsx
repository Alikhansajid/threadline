import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getOrgContext } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import FactoryInquiriesClient from "./FactoryInquiriesClient";

export default async function FactoryInquiriesPage() {
  const { organization, role } = await getOrgContext();

  const [inquiries, teamMembers] = await Promise.all([
    prisma.inquiry.findMany({
      where: {
        organizationId: organization.id,
      },
      include: {
        assignedUser: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        styles: true,
        approvalSnapshots: {
          orderBy: { approvedAt: "desc" },
          take: 1,
        },
        quotations: {
          select: { id: true, quotationNumber: true, status: true },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.orgMembership.findMany({
      where: {
        organizationId: organization.id,
        deletedAt: null,
      },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    }),
  ]);

  const mappedTeam = teamMembers.map((m) => ({
    id: m.user.id,
    name: `${m.user.firstName || ""} ${m.user.lastName || ""}`.trim() || m.user.email,
    email: m.user.email,
    role: m.role,
  }));

  const activeInquiries = inquiries.filter((inq) => inq.status !== "DRAFT");

  return (
    <FactoryInquiriesClient
      initialInquiries={activeInquiries}
      teamMembers={mappedTeam}
      userRole={role}
    />
  );
}
