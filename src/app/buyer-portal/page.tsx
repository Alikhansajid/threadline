import { textParam,pageNumber, windowFor, type ListParams } from "@/lib/paging";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

import BuyerPortalClient from "./BuyerPortalClient";

import { getOrCreateBuyerContext } from "@/lib/buyer-context";

export default async function BuyerPortalPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const { buyerProfile, organization } = await getOrCreateBuyerContext(
    session.user.id,
    session.user.organizationId
  );

  if (!buyerProfile || !buyerProfile.companyName) {
    redirect("/buyer/onboarding");
  }

  const factory = { select: { id: true, name: true, location: true } };
  const params=await searchParams;
  const q=textParam(params.q);
  const view=textParam(params.view);
  const page=pageNumber(params.page);
  const user=session.user.id;
  const summaries=await prisma.$queryRaw<{id:string;office:string;status:string;matches:boolean;pct:number;days:number}[]>`
    SELECT a.id,a."organizationId" office,a.status,
      (${q}='' OR strpos(lower(concat_ws(chr(10),o."poNumber",o."buyerName",org.name,x.styles)),lower(${q}))>0) matches,
      coalesce(floor(x.done*100.0/nullif(x.qty,0)),0)::int pct,
      ceil(extract(epoch from (o.deadline-${new Date()}::timestamp))/86400)::int days
    FROM "OrderBuyerAccess" a JOIN "Order" o ON o.id=a."orderId" AND o."organizationId"=a."organizationId"
    JOIN "Organization" org ON org.id=a."organizationId"
    LEFT JOIN LATERAL (SELECT id FROM "OrderStage" WHERE "orderId"=o.id AND "organizationId"=org.id ORDER BY sequence DESC,id DESC LIMIT 1) f ON true
    LEFT JOIN LATERAL (
      SELECT sum(i."totalQty") qty,string_agg(i."styleName",' ') styles,
        sum(least(i."totalQty",coalesce((SELECT sum(quantity) FROM "StageProgressLog" l WHERE l."orderLineItemId"=i.id
          AND l."organizationId"=org.id AND l."orderStageId"=f.id),0))) done
      FROM "OrderLineItem" i WHERE i."orderId"=o.id AND i."organizationId"=org.id AND i."deletedAt" IS NULL
    ) x ON true
    WHERE a."buyerUserId"=${user} AND a.status IN ('ACCEPTED','PENDING') AND o."deletedAt" IS NULL
    ORDER BY a."grantedAt" DESC,a.id DESC`;
  const accepted=summaries.filter(r=>r.status==="ACCEPTED");
  const pending=summaries.filter(r=>r.status==="PENDING");
  const limits=new Map([["due-7",7],["due-14",14],["due-1month",30],["due-2month",60]]);
  const limit=limits.get(view);
  const matched=accepted.filter(r=>r.matches && (view==="completed"?r.pct===100:view==="overdue"?r.pct<100&&r.days<0:
    limit?r.pct<100&&r.days>=0&&r.days<=limit:true));
  const progressBins=[0,0,0,0,0];
  for(const row of matched)progressBins[Math.max(0,Math.min(4,Math.floor(row.pct/25)))]++;
  const ids=(rows:typeof accepted,n:number)=>rows.slice(windowFor(n).skip,n*10).map(r=>r.id);
  const [pendingOrders,accessList] = await Promise.all([prisma.orderBuyerAccess.findMany({
    where: { buyerUserId: session.user.id, status: "PENDING", id:{in:ids(pending,pageNumber(params.pending))}, order: { deletedAt: null } },
    select: {
      id: true, organization: factory,
      order: { select: {
        poNumber: true, buyerName: true, deadline: true,
        lineItems: { where: { deletedAt: null }, select: { totalQty: true, styleName: true } },
      } },
    },
    orderBy: [{ grantedAt: "desc" },{id:"desc"}],
  }),prisma.orderBuyerAccess.findMany({
    where: { buyerUserId: session.user.id, status: "ACCEPTED", id:{in:ids(matched,page)}, order: { deletedAt: null } },
    select:{organizationId:true,organization:factory,order:{select:{
      id:true,organizationId:true,buyerName:true,deadline:true,poNumber:true,updatedAt:true,
      stages:{orderBy:[{sequence:"asc"},{id:"asc"}],select:{id:true,name:true,color:true}},
      lineItems:{where:{deletedAt:null},select:{id:true,itemCode:true,styleName:true,totalQty:true,
        stageProgress:{select:{orderStageId:true,quantity:true}}}}
    }}},
    orderBy: [{ grantedAt: "desc" },{id:"desc"}],
  })]);

  const acceptedOrders = accessList.filter(a => a.order.organizationId === a.organizationId);
  const groupedByOrg: { [orgId: string]: { org: typeof acceptedOrders[number]["organization"]; items: typeof acceptedOrders } } = {};
  for (const item of acceptedOrders) {
    const orgId = item.organization.id;
    if (!groupedByOrg[orgId]) {
      groupedByOrg[orgId] = { org: item.organization, items: [] };
    }
    groupedByOrg[orgId].items.push(item);
  }

  const totalOrders = accepted.length;
  const totalSuppliers = new Set(accepted.map(a=>a.office)).size;

  const serializedProfile = {
    id: buyerProfile.id,
    userId: buyerProfile.userId,
    email: buyerProfile.email,
    companyName: buyerProfile.companyName || "",
    firstName: buyerProfile.firstName || "",
    lastName: buyerProfile.lastName || "",
    phone: buyerProfile.phone || "",
    country: buyerProfile.country || "",
    location: buyerProfile.location || "",
    businessType: buyerProfile.businessType || "",
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <BuyerPortalClient
        overdue={accepted.filter(r=>r.pct<100&&r.days<0).length} dueSoon={accepted.filter(r=>r.pct<100&&r.days>=0&&r.days<=7).length}
        progressBins={progressBins} pendingTotal={pending.length} matched={matched.length}
        groupedByOrg={groupedByOrg}
        buyerProfile={serializedProfile}
        totalOrders={totalOrders}
        totalSuppliers={totalSuppliers}
        pendingOrders={pendingOrders}
        hasFactoryOrg={!!session.user.organizationId}
        userRole={session.user.role}
        orgName={organization?.name}
      />
    </div>
  );
}
