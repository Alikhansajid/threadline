import { getOrgContext } from "@/lib/auth-helpers";
import { orderScope, inquiryScope, personalRecord } from "@/lib/order-scope";
import { prisma } from "@/lib/prisma";
import { managesOffice } from "@/lib/team-access";

// Legacy links are scalar IDs, without Prisma relations to Order.
// An explicit summary grant must never expand regular commercial queries.
export async function commercialScope(context?: Awaited<ReturnType<typeof getOrgContext>>) {
  const ctx = context ?? await getOrgContext();
  const organizationId = ctx.organization.id;
  if (ctx.role !== "OWNER" && ctx.role !== "MARKETING_DEPARTMENT") {
    throw new Error("Marketing membership required");
  }
  const ids = managesOffice(ctx) ? null : (await prisma.order.findMany({
    where: orderScope(ctx), select: { id: true },
  })).map(order => order.id);
  const inquiry = { OR: [{ inquiryId: null }, { inquiry: { is: inquiryScope(ctx) } }] };
  const personal = personalRecord(ctx);
  const invoice = ids ? { organizationId, OR: [
    { orderId: null, ...personal }, { orderId: { in: ids } },
  ] } : { organizationId };
  const costing = ids ? { organizationId, OR: [
    { linkedOrderId: null }, { linkedOrderId: { in: ids } },
  ], AND: [inquiry, { OR: [{ linkedOrderId: { not: null } }, { inquiryId: { not: null } }, personal] }] } : { organizationId, AND: [inquiry] };
  const quotation = {
    organizationId,
    AND: [
      inquiry,
      { OR: [{ costingSheetId: null }, { costingSheet: { is: costing } }] },
      ...(ids ? [
        { OR: [{ convertedOrderId: null }, { convertedOrderId: { in: ids } }] },
        { OR: [{ convertedOrderId: { not: null } }, { inquiryId: { not: null } }, { costingSheetId: { not: null } }, personal] },
      ] : []),
    ],
  };
  return { costing, quotation, invoice };
}
