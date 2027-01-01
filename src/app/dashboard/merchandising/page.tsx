import { Prisma, SampleType, SampleStatus, QuotationStatus } from "@prisma/client";
import { textParam, pageNumber, containsText, windowFor, type ListParams } from "@/lib/paging";
import { managesOffice } from "@/lib/team-access";
import { orderScope, sampleScope, packingScope } from "@/lib/order-scope";
import { Suspense } from "react";
import { commercialScope } from "@/lib/commercial-scope";
import { getOrgContext } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import MerchandisingClient from "@/components/MerchandisingClient";
import { Loader2 } from "lucide-react";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Merchandising Suite | Threadline SAAS",
  description: "Comprehensive Time & Action, Sample Lifecycle, Quotation Slabs, BOM Indents, and Export Packing List Matrix",
};

export default async function MerchandisingPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const context = await getOrgContext();
  const { organization, role } = context;
  const linked = role === "MARKETING_DEPARTMENT"
    ? { OR: [{ orderId: null }, { order: orderScope(context) }] }
    : {};
  if (role !== "OWNER" && role !== "MARKETING_DEPARTMENT") {
    redirect("/dashboard");
  }

  const params=await searchParams;
  const tab=textParam(params.tab)||"ta";
  const id=textParam(params.orderId);
  const scope=id?{orderId:id}:{};
  const q=textParam(params.q);
  const match=containsText(q);
  const status=textParam(params.status);
  const sampleId=textParam(params.sampleId);
  const type=Object.values(SampleType).find(t=>t===params.type);
  const sampleStatus:Prisma.SampleRequestWhereInput["status"]=status==="ACTIVE"?{notIn:["APPROVED","CANCELLED","PRODUCTION_RELEASED"]}:
    status==="AWAITING_BUYER"?{in:["BUYER_REVIEW","UNDER_BUYER_REVIEW","DELIVERED"]}:
    status==="REVISION_REQUIRED"?{in:["REVISION_REQUIRED","REJECTED","REJECTED_RESUBMIT"]}:
    status==="APPROVED"?{in:["APPROVED","APPROVED_WITH_COMMENTS","PRODUCTION_RELEASED"]}:
    Object.values(SampleStatus).find(s=>s===status);
  const commercial=await commercialScope(context);
  const baseOrders={...orderScope(context),...(id?{id}:{})};
  const baseTa={organizationId:organization.id,order:baseOrders};
  const baseSample={...sampleScope(context),...scope};
  const baseBom={organizationId:organization.id,...linked,...scope};
  const basePacking={AND:[packingScope(context),scope]};
  const baseQuote={...commercial.quotation,...(id?{convertedOrderId:id}:{})};
  const audit={organizationId:organization.id,module:{notIn:["TEAMS","OPERATIONS","SHIPPING","COMMERCIAL"]},...(id?{entityId:id}:{})};
  const orderFilter:Prisma.OrderWhereInput={AND:[baseOrders,status&&status!=="ALL"?{orderStatus:status}:{},q?{OR:[
    {poNumber:match},{buyerName:match},{brand:match},{lineItems:{some:{deletedAt:null,OR:[{itemCode:match},{styleName:match}]}}}
  ]}:{}]};
  const taFilter={...baseTa,...(q?{OR:[{order:{poNumber:match}},{order:{buyerName:match}},{executions:{some:{name:match}}}]}:{})};
  const sampleFilter:Prisma.SampleRequestWhereInput={AND:[baseSample,{sampleType:type,status:sampleStatus,...(sampleId?{id:sampleId}:{})},q?{OR:[
    {sampleNumber:match},{styleCode:match},{styleName:match},{buyerName:match},{order:{poNumber:match}},{colorway:match}
  ]}:{}]};
  const bomFilter={AND:[baseBom,q?{OR:[{styleName:match},{styleCode:match},{order:{poNumber:match}},{items:{some:{itemName:match}}}]}:{}]};
  const packFilter={AND:[basePacking,q?{OR:[{packingListNumber:match},{order:{buyerName:match}},{order:{poNumber:match}}]}:{}]};
  const quoteFilter={...baseQuote,status:Object.values(QuotationStatus).find(v=>v===status)};
  const window=windowFor(pageNumber(params.page));
  const [orders,ta,sample,bom,packing,quote,matched]=await Promise.all([
    prisma.order.count({where:baseOrders}),prisma.orderTaSchedule.count({where:baseTa}),
    prisma.sampleRequest.count({where:baseSample}),prisma.styleBOM.count({where:baseBom}),
    prisma.packingList.count({where:basePacking}),prisma.quotation.count({where:baseQuote}),
    tab==="orders"?prisma.order.count({where:orderFilter}):
    tab==="ta"?prisma.orderTaSchedule.count({where:taFilter}):
    tab==="sample"?prisma.sampleRequest.count({where:sampleFilter}):
    tab==="bom"?prisma.styleBOM.count({where:bomFilter}):
    tab==="packing"?prisma.packingList.count({where:packFilter}):
    tab==="quote"?prisma.quotation.count({where:quoteFilter}):
    managesOffice(context)?prisma.auditLog.count({where:audit}):0,
  ]);

  const records = await Promise.all([
    id || tab==="orders" ? prisma.order.findMany({
      where:id ? baseOrders : orderFilter,...(id?{take:1,skip:0}:window),
      include: {
        lineItems: { where: { deletedAt: null } },
      },
      orderBy:[{createdAt:"desc"},{id:"desc"}],
    }):[],
    tab==="ta" && prisma.orderTaSchedule
      ? prisma.orderTaSchedule.findMany({
          where:taFilter,...window,
          include: {
            order: { select: { poNumber: true, buyerName: true } },
            executions: { orderBy: { plannedDate: "asc" } },
          },
          orderBy:[{updatedAt:"desc"},{id:"desc"}],
        })
      : Promise.resolve([]),
    tab==="sample" && prisma.sampleRequest
      ? prisma.sampleRequest.findMany({
          where:sampleFilter,...window,
          include: {
            order: { select: { poNumber: true, buyerName: true } },
            revisions: { orderBy: { revisionNumber: "desc" } },
          },
          orderBy:[{updatedAt:"desc"},{id:"desc"}],
        })
      : Promise.resolve([]),
    [],
    tab==="quote" && prisma.quotation
      ? prisma.quotation.findMany({
          where:quoteFilter,...window,
          include: {
            inquiry: true,
            revisions: {
              orderBy: { revisionNumber: "desc" },
              include: { slabs: true },
            },
          },
          orderBy:[{createdAt:"desc"},{id:"desc"}],
        })
      : Promise.resolve([]),
    tab==="bom" && prisma.styleBOM
      ? prisma.styleBOM.findMany({
          where:bomFilter,...window,
          include: {
            items: true,
            requisitions: { include: { items: true } },
          },
          orderBy:[{createdAt:"desc"},{id:"desc"}],
        })
      : Promise.resolve([]),
    [],
    tab==="packing" && prisma.packingList
      ? prisma.packingList.findMany({
          where:packFilter,...window,
          include: {
            order: { select: { poNumber: true, buyerName: true, lineItems: true } },
            cartons: true,
            exportPackages: true,
          },
          orderBy:[{createdAt:"desc"},{id:"desc"}],
        })
      : Promise.resolve([]),
    tab==="audit" && managesOffice(context) && prisma.auditLog
      ? prisma.auditLog.findMany({
          where:audit,...window,
          orderBy:[{createdAt:"desc"},{id:"desc"}],

        })
      : Promise.resolve([]),
    [],
    tab==="ta" && prisma.taTemplate
      ? prisma.taTemplate.findMany({
          where: { organizationId: organization.id },
          include: { milestones: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
  ]).catch(() => null);
  if (!records) return <p role="alert">Could not load merchandising data. Refresh the page to retry.</p>;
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
  ] = records;

  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[600px]">
          <Loader2 className="h-8 w-8 animate-spin text-[#8BC53D]" />
        </div>
      }
    >
      <MerchandisingClient key={tab+"-"+id} totals={{orders,ta,sample,bom,packing,quote,matched}}
        initialOrders={fetchedOrders}
        initialTaSchedules={fetchedTa}
        initialSamples={fetchedSamples}
        initialInquiries={fetchedInquiries}
        initialQuotations={fetchedQuotations}
        initialBoms={fetchedBoms}
        initialRequisitions={fetchedReqs}
        initialPackingLists={fetchedPacking}
        canAudit={managesOffice(context)}
        initialAuditLogs={fetchedAudit}
        initialCostingSheets={fetchedCosting}
        initialTaTemplates={fetchedTemplates}
      />
    </Suspense>
  );
}
