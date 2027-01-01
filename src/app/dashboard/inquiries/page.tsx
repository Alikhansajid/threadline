

import { getOrgContext } from "@/lib/auth-helpers";
import { getFactoryInquiries } from "@/app/actions/inquiry";
import { prisma } from "@/lib/prisma";
import FactoryInquiriesClient from "./FactoryInquiriesClient";

export default async function FactoryInquiriesPage({searchParams}:{searchParams:Promise<import("@/lib/paging").ListParams>}) {
  const { organization, role } = await getOrgContext();

  const [inquiriesRes, teamMembers] = await Promise.all([
    getFactoryInquiries(await searchParams),
    prisma.orgMembership.findMany({
      where: {
        organizationId: organization.id,
        deletedAt: null, user: { deletedAt: null }, role: { in: ["OWNER", "MARKETING_DEPARTMENT"] },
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

  if(!inquiriesRes.metrics)return <p role="alert">Could not load inquiries. Refresh to retry.</p>;
  return (
    <FactoryInquiriesClient
      metrics={inquiriesRes.metrics} matches={inquiriesRes.matches}
      initialInquiries={initialInquiries}
      teamMembers={mappedTeam}
      userRole={role}
    />
  );
}
