import type { OfficeTitle, OrgRole } from "@prisma/client";

export const titleNames: Record<OfficeTitle, string> = {
  MANAGING_DIRECTOR: "Managing director",
  MARKETING_HEAD: "Marketing head",
  MERCHANDISING_MANAGER: "Merchandising manager",
  SENIOR_MERCHANDISER: "Senior merchandiser",
  MERCHANDISER: "Merchandiser",
  ASSISTANT: "Assistant merchandiser",
};

export type Authority = {
  role: OrgRole;
  userId: string;
  title?: OfficeTitle | null;
  ledTeamIds?: string[];
};

export function managesOffice(actor: Authority) {
  return actor.role === "OWNER" || (actor.role === "MARKETING_DEPARTMENT" &&
    (actor.title === "MANAGING_DIRECTOR" || actor.title === "MARKETING_HEAD"));
}

export function supervises(actor: Authority, teamId?: string | null) {
  return managesOffice(actor) || (actor.role === "MARKETING_DEPARTMENT" &&
    !!teamId && !!actor.ledTeamIds?.includes(teamId));
}

export function canAllocate(actor: Authority, from: string | null, to: string | null) {
  return managesOffice(actor) || (from === to && supervises(actor, from));
}

// A lead may hold a personal assignment in another team, but cannot gain
// extra cross-team visibility by receiving a share.
export function acceptsGrant(ledTeamIds: string[], teamId?: string | null) {
  return !ledTeamIds.length || (!!teamId && ledTeamIds.includes(teamId));
}

export function activeWindow(now: Date) {
  return { revokedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] };
}

export function approvesPrices(actor: Authority & { teamsEnabled: boolean }) {
  if (!actor.teamsEnabled) return actor.role === "OWNER";
  return (actor.role === "OWNER" || actor.role === "MARKETING_DEPARTMENT") &&
    (actor.title === "MARKETING_HEAD" || actor.title === "MANAGING_DIRECTOR");
}

export const staffRoles = {
  PRODUCTION_DEPARTMENT: "Production Department",
  MARKETING_DEPARTMENT: "Marketing Department",
  ...titleNames,
  TEAM_LEADER: "Team leader",
  OWNER: "Owner",
};
export type StaffRole = keyof typeof staffRoles;

export function staffLabel(role: OrgRole, title?: OfficeTitle | null, team?: string | null) {
  if (role === "BUYER") return "Buyer";
  const label = title ? titleNames[title] : staffRoles[role];
  if (!team) return label;
  return (title ? label + " / " : "") + "Team leader (" + team + ")";
}

export function staffAccess(role: StaffRole) {
  switch (role) {
    case "OWNER": return "Manage the office, employee access and billing.";
    case "PRODUCTION_DEPARTMENT": return "Report progress on assigned production work.";
    case "MANAGING_DIRECTOR":
    case "MARKETING_HEAD": return "See all office orders, manage teams and approve prices.";
    case "TEAM_LEADER": return "Supervise only the selected team's work.";
    case "ASSISTANT": return "Work on assigned tasks and explicitly shared assistance.";
    case "MERCHANDISING_MANAGER": return "Manage assigned work and review eligible purchase requests.";
    default: return "Manage assigned inquiries and orders.";
  }
}
