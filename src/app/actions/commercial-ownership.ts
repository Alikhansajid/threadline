"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getOrgContext } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { managesOffice } from "@/lib/team-access";
import { staffAuthority } from "@/lib/team-store";

const id = z.string().trim().min(1).max(128);
const fields = z.object({
  office: id, employee: id, record: id, previous: id.or(z.literal("")),
  kind: z.enum(["costingSheetId","quotationId","invoiceRecordId","packingListId"]),
});

export async function transferCommercial(_state: { success?: string; error?: string }, form: FormData) {
  const result = fields.safeParse(Object.fromEntries(form));
  if (!result.success) return { error: "Select an employee and a record." };
  const { office: organizationId, employee, record, previous, kind } = result.data;
  const ctx = await getOrgContext();
  if (!ctx.ownershipEnabled || !managesOffice(ctx) || organizationId !== ctx.organization.id ||
    !(await getSubscriptionAccess(organizationId,ctx.subscription)).canAccess) return { error: "Assignment unavailable." };
  try {
    await prisma.$transaction(async tx => {
      const actor = await staffAuthority(tx, organizationId, ctx.userId);
      if (!actor || !managesOffice(actor) || !await staffAuthority(tx, organizationId, employee))
        throw new Error("Inactive membership");
      const base = { id: record, organizationId };
      const select = { ownership: { select: { userId: true } } };
      const work = kind === "costingSheetId" ? await tx.costingSheet.findFirst({
        where: { ...base, inquiryId: null, linkedOrderId: null }, select,
      }) : kind === "quotationId" ? await tx.quotation.findFirst({
        where: { ...base, inquiryId: null, costingSheetId: null, convertedOrderId: null }, select,
      }) : kind === "invoiceRecordId" ? await tx.invoiceRecord.findFirst({
        where: { ...base, orderId: null }, select,
      }) : await tx.packingList.findFirst({ where: { ...base, orderId: null }, select });
      if (!work || (work.ownership?.userId ?? "") !== previous || previous === employee)
        throw new Error("Assignment changed");
      const key = { organizationId, [kind]: record };
      if (previous) {
        const changed = await tx.commercialOwner.updateMany({ where: { ...key, userId: previous }, data: { userId: employee } });
        if (changed.count !== 1) throw new Error("Assignment changed");
      } else {
        await tx.commercialOwner.create({ data: { ...key, userId: employee } });
      }
      await tx.auditLog.create({ data: {
        organizationId, userId: ctx.userId, module: "COMMERCIAL", entityId: record, entityType: kind,
        action: "TRANSFER", previousState: { userId: previous || null }, newState: { userId: employee },
      } });
    }, { isolationLevel: "Serializable" });
  } catch {
    return { error: "Check the owner and active staff, then refresh and retry." };
  }
  revalidatePath("/dashboard","layout");
  return { success: "Assigned." };
}
