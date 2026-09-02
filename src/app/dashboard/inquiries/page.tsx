import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getOrgContext } from "@/lib/auth-helpers";
import { getFactoryInquiries } from "@/app/actions/inquiry";
import { prisma } from "@/lib/prisma";
import FactoryInquiriesClient from "./FactoryInquiriesClient";

export default async function FactoryInquiriesPage() {
  const { organization, role } = await getOrgContext();

  const [inquiriesRes, teamMembers] = await Promise.all([
    getFactoryInquiries(),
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

  const initialInquiries = inquiriesRes.data || [];

  return (
    <FactoryInquiriesClient
      initialInquiries={initialInquiries}
      teamMembers={mappedTeam}
      userRole={role}
    />
  );
}
