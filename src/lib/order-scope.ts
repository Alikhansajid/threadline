import { managesOffice, type Authority } from "./team-access";

type Context = Authority & { inquiryTeams?: boolean; ownershipEnabled?: boolean; organization: { id: string } };

export function orderScope(context: Context) {
  const { userId, organization, role, ledTeamIds } = context;
  if (!userId || !organization.id) throw new Error("Missing office context");
  const office = { organizationId: organization.id, deletedAt: null };
  switch (role) {
    case "OWNER":
      return office;
    case "PRODUCTION_DEPARTMENT":
      return { ...office, floorWork: { some: { userId, organizationId: organization.id } } };
    case "MARKETING_DEPARTMENT":
      if (managesOffice(context)) return office;
      if (ledTeamIds?.length) {
        return { ...office, OR: [
          { merchandiserUserId: userId },
          { allocation: { teamId: { in: ledTeamIds }, organizationId: organization.id } },
        ] };
      }
      return { ...office, merchandiserUserId: userId };
    default:
      throw new Error("Staff membership required");
  }
}

// Never let a missing migration or owner row widen access to orphaned records.
export function personalRecord(context: Context) {
  return context.ownershipEnabled
    ? { ownership: { is: { userId: context.userId, organizationId: context.organization.id } } }
    : { id: { in: [] as string[] } };
}

export function recordOwner(context: Context, standalone: boolean) {
  if (!standalone) return {};
  if (!context.ownershipEnabled) {
    if (!managesOffice(context)) throw new Error("Standalone ownership setup is pending.");
    return {};
  }
  return { ownership: { create: { userId: context.userId } } };
}

export function packingScope(context: Context) {
  const order = orderScope(context);
  return {
    organizationId: order.organizationId,
    ...(context.role === "PRODUCTION_DEPARTMENT" ? { order } : !managesOffice(context) ? { OR: [{ orderId: null, ...personalRecord(context) }, { order }] } : {}),
  };
}

export function recipientScope(ctx: Context) {
  const supplierOrgId = ctx.organization.id;
  if (managesOffice(ctx)) return { supplierOrgId };
  if (ctx.role !== "MARKETING_DEPARTMENT" || !ctx.userId || !supplierOrgId) throw new Error("Office staff required");
  return { supplierOrgId, OR: [
    { assignedUserId: ctx.userId },
    ...(ctx.inquiryTeams && ctx.ledTeamIds?.length ? [{
      inquiry: { desks: { some: { organizationId: supplierOrgId, teamId: { in: ctx.ledTeamIds } } } },
    }] : []),
  ] };
}

export function inquiryScope(ctx: Context) {
  const organizationId = ctx.organization.id;
  return { OR: [
    { organizationId, recipients: { none: {} }, ...(managesOffice(ctx) ? {} : { assignedUserId: ctx.userId }) },
    { recipients: { some: recipientScope(ctx) } },
  ] };
}

export function sampleScope(ctx: Context) {
  return { organizationId: ctx.organization.id, OR: [
    { order: orderScope(ctx) },
    { orderId: null, ...(managesOffice(ctx) ? {} : { assignedUserId: ctx.userId }) },
  ] };
}
