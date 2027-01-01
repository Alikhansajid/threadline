import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cache } from "react";

// Per-request check keeps existing offices usable before the additive migration.
export const teamsAvailable = cache(async () => {
  const [row] = await prisma.$queryRaw<{ ready: boolean }[]>`
    SELECT to_regclass('"OfficeTeam"') IS NOT NULL
       AND to_regclass('"OfficePosition"') IS NOT NULL
       AND to_regclass('"TeamSeat"') IS NOT NULL
       AND to_regclass('"TeamAllocation"') IS NOT NULL
       AND to_regclass('"WorkGrant"') IS NOT NULL AS ready`;
  return row.ready;
});

export async function staffAuthority(db: Prisma.TransactionClient, organizationId: string, userId: string) {
  const member = await db.orgMembership.findFirst({
    where: { organizationId, userId, deletedAt: null, user: { deletedAt: null },
      role: { in: ["OWNER", "MARKETING_DEPARTMENT"] } },
    select: { userId: true, role: true, position: true,
      teamSeats: { select: { teamId: true, leads: true } } },
  });
  if (!member) return null;
  return {
    userId, role: member.role, title: member.position?.title,
    ledTeamIds: member.teamSeats.filter(s => s.leads).map(s => s.teamId),
    teamIds: member.teamSeats.map(s => s.teamId),
  };
}

export const inquiryTeamsAvailable = cache(async () => {
  const [row] = await prisma.$queryRaw<{ ready: boolean }[]>`
    SELECT to_regclass('"InquiryDesk"') IS NOT NULL AS ready`;
  return row.ready;
});

export const ownershipAvailable = cache(async () => {
  const [row] = await prisma.$queryRaw<{ ready: boolean }[]>`SELECT to_regclass('"CommercialOwner"') IS NOT NULL AS ready`;
  return row.ready;
});
