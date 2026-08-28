import { Suspense } from "react";
import { getOrgContext } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import MerchandisingClient from "@/components/MerchandisingClient";
import { Loader2 } from "lucide-react";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Merchandising Suite | Threadline SAAS",
  description: "Comprehensive Time & Action, Sample Lifecycle, Quotation Slabs, BOM Indents, and Export Packing List Matrix",
};

export default async function MerchandisingPage() {
  const { organization, role } = await getOrgContext();
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    redirect("/dashboard");
  }

  let orders: any[] = [];
  let taSchedules: any[] = [];
  let samples: any[] = [];
  let inquiries: any[] = [];
  let quotations: any[] = [];
  let boms: any[] = [];
  let requisitions: any[] = [];
  let packingLists: any[] = [];
  let auditLogs: any[] = [];
  let costingSheets: any[] = [];
  let taTemplates: any[] = [];

  try {
    const [
      fetchedOrders,
      fetchedTa,
      fetchedSamples,
      fetchedInquiries,
      fetchedQuotations,
      fetchedBoms,
      fetchedReqs,
      fetchedPacking,
      fetchedAudit,
      fetchedCosting,
      fetchedTemplates,
    ] = await Promise.all([
      prisma.order.findMany({
        where: { organizationId: organization.id, deletedAt: null },
        select: { id: true, poNumber: true, buyerName: true, lineItems: true, deadline: true },
        orderBy: { createdAt: "desc" },
      }),
      (prisma as any).orderTaSchedule
        ? (prisma as any).orderTaSchedule.findMany({
            where: { organizationId: organization.id },
            include: {
              order: { select: { poNumber: true, buyerName: true } },
              executions: { orderBy: { plannedDate: "asc" } },
            },
            orderBy: { updatedAt: "desc" },
          })
        : Promise.resolve([]),
      (prisma as any).sampleRequest
        ? (prisma as any).sampleRequest.findMany({
            where: { organizationId: organization.id },
            include: {
              order: { select: { poNumber: true, buyerName: true } },
              revisions: { orderBy: { revisionNumber: "desc" } },
            },
            orderBy: { updatedAt: "desc" },
          })
        : Promise.resolve([]),
      (prisma as any).inquiry
        ? (prisma as any).inquiry.findMany({
            where: { organizationId: organization.id },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      (prisma as any).quotation
        ? (prisma as any).quotation.findMany({
            where: { organizationId: organization.id },
            include: {
              inquiry: true,
              revisions: {
                orderBy: { revisionNumber: "desc" },
                include: { slabs: true },
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      (prisma as any).styleBOM
        ? (prisma as any).styleBOM.findMany({
            where: { organizationId: organization.id },
            include: {
              items: true,
              requisitions: { include: { items: true } },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      (prisma as any).materialRequisition
        ? (prisma as any).materialRequisition.findMany({
            where: { organizationId: organization.id },
            include: { items: true },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      (prisma as any).packingList
        ? (prisma as any).packingList.findMany({
            where: { organizationId: organization.id },
            include: {
              order: { select: { poNumber: true, buyerName: true, lineItems: true } },
              cartons: true,
              exportPackages: true,
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      (prisma as any).auditLog
        ? (prisma as any).auditLog.findMany({
            where: { organizationId: organization.id },
            orderBy: { createdAt: "desc" },
            take: 50,
          })
        : Promise.resolve([]),
      (prisma as any).costingSheet
        ? (prisma as any).costingSheet.findMany({
            where: { organizationId: organization.id },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      (prisma as any).taTemplate
        ? (prisma as any).taTemplate.findMany({
            where: { organizationId: organization.id },
            include: { milestones: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
    ]);

    orders = fetchedOrders;
    taSchedules = fetchedTa;
    samples = fetchedSamples;
    inquiries = fetchedInquiries;
    quotations = fetchedQuotations;
    boms = fetchedBoms;
    requisitions = fetchedReqs;
    packingLists = fetchedPacking;
    auditLogs = fetchedAudit;
    costingSheets = fetchedCosting;
    taTemplates = fetchedTemplates;
  } catch (err) {
    console.error("Error loading merchandising data:", err);
  }

  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[600px]">
          <Loader2 className="h-8 w-8 animate-spin text-[#8BC53D]" />
        </div>
      }
    >
      <MerchandisingClient
        initialOrders={orders}
        initialTaSchedules={taSchedules}
        initialSamples={samples}
        initialInquiries={inquiries}
        initialQuotations={quotations}
        initialBoms={boms}
        initialRequisitions={requisitions}
        initialPackingLists={packingLists}
        initialAuditLogs={auditLogs}
        initialCostingSheets={costingSheets}
        initialTaTemplates={taTemplates}
      />
    </Suspense>
  );
}
