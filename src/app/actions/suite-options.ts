"use server";
import { prisma } from "@/lib/prisma";
import { getOrgContext } from "@/lib/auth-helpers";
import { orderScope, inquiryScope } from "@/lib/order-scope";
import { commercialScope } from "@/lib/commercial-scope";
import { containsText, textParam, pageNumber, windowFor } from "@/lib/paging";

export async function suiteOptions(kind:string,query:string,page:string) {
  const ctx=await getOrgContext();
  if(ctx.role!=="OWNER" && ctx.role!=="MARKETING_DEPARTMENT")throw Error("Staff access required");
  const q=textParam(query);
  const match=containsText(q);
  const window={...windowFor(pageNumber(page)),take:11,orderBy:[{createdAt:"desc" as const},{id:"desc" as const}]};
  if(kind==="order")return {orders:await prisma.order.findMany({...window,
    where:{AND:[orderScope(ctx),q?{OR:[{buyerName:match},{poNumber:match},{lineItems:{some:{deletedAt:null,styleName:match}}}]}:{}]},
    select:{id:true,poNumber:true,buyerName:true,deadline:true,lineItems:{where:{deletedAt:null},select:{id:true,itemCode:true,styleName:true,totalQty:true}}}
  })};
  if(kind==="inquiry")return {inquiries:await prisma.inquiry.findMany({...window,
    where:{organizationId:ctx.organization.id,AND:[inquiryScope(ctx),q?{OR:[{inquiryNumber:match},{buyerName:match}]}:{}]},
    select:{id:true,inquiryNumber:true,buyerName:true,styleCode:true}
  })};
  if(kind==="costing")return {costings:await prisma.costingSheet.findMany({...window,
    where:{AND:[(await commercialScope(ctx)).costing,q?{OR:[{sheetNumber:match},{customerName:match},{styleCode:match}]}:{}]},
    select:{id:true,sheetNumber:true,customerName:true,styleCode:true}
  })};
  throw Error("Unknown option");
}

export async function findDashboardOrders(query:string) {
  const ctx=await getOrgContext();
  const q=textParam(query);
  if(!q)return [];
  const {orderIndex}=await import("@/lib/order-index");
  const index=await orderIndex(ctx,{q},false);
  const [orders,rules]=await Promise.all([
    prisma.order.findMany({where:{AND:[orderScope(ctx),{id:{in:index.ids.slice(0,7)}}]},
      orderBy:[{createdAt:"desc"},{id:"desc"}],
      select:{id:true,poNumber:true,buyerName:true,lineItems:{where:{deletedAt:null},select:{styleName:true}}}}),
    ctx.role==="OWNER"?[]:prisma.orderVisibilityRule.findMany({
      where:{organizationId:ctx.organization.id,orderId:{in:index.ids},role:ctx.role,showBuyerName:false},select:{orderId:true}})
  ]);
  return orders.map(o=>({id:o.id,po:o.poNumber||"Order",buyer:rules.some(r=>r.orderId===o.id)?"Confidential":o.buyerName,
    styles:o.lineItems.map(l=>l.styleName).join(", ")}));
}
