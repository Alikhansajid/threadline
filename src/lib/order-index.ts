import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { orderScope } from "./order-scope";
import { pageNumber,textParam,type ListParams } from "./paging";
import type { getOrgContext } from "./auth-helpers";

type Context=Awaited<ReturnType<typeof getOrgContext>>;
type Row={id:string|null;total:number;active:number;completed:number;shipped:number;late:number};

// Use the existing permission predicate for every restricted role. Only IDs cross
// the DB boundary for scope resolution, never commercial data or progress logs.
export async function orderIndex(ctx: Context, params: ListParams, shipping:boolean, progress=false) {
  const office=ctx.organization.id;
  const ids=ctx.role==="OWNER" ? null : (await prisma.order.findMany({
    where:orderScope(ctx),select:{id:true}
  })).map(row=>row.id);
  const scope=ids===null ? Prisma.empty : Prisma.sql`AND o.id IN (SELECT jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb))`;
  const q=textParam(params.q);
  const linked=progress?textParam(params.orderId):"";
  const tab=progress?"active":textParam(params.tab);
  const dispatch=shipping && !progress ? Prisma.sql`
    SELECT "orderId", sum(pieces) as pieces FROM "Dispatch" WHERE "organizationId"=${office} GROUP BY "orderId"`
    : Prisma.sql`SELECT null::text as "orderId",0 as pieces WHERE false`;
  const complete=progress ? Prisma.sql`
    f.id IS NOT NULL AND l.qty IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM "OrderLineItem" i LEFT JOIN output u ON u."orderLineItemId"=i.id AND u."orderStageId"=f.id
      WHERE i."orderId"=o.id AND i."deletedAt" IS NULL AND i."totalQty">COALESCE(u.qty,0)
    )` : Prisma.sql`(o."orderStatus"='COMPLETED' OR (l.qty>0 AND l.qty=d.pieces))`;
  const rows=await prisma.$queryRaw<Row[]>(Prisma.sql`
    WITH lines AS (
      SELECT "orderId",sum("totalQty") qty,
        bool_or(strpos(lower("styleName"),lower(${q}))>0 OR (${progress} AND strpos(lower("itemCode"),lower(${q}))>0)) matches
      FROM "OrderLineItem" WHERE "organizationId"=${office} AND "deletedAt" IS NULL GROUP BY "orderId"
    ), shipped AS (${dispatch}),
    ${progress?Prisma.sql`output AS (
      SELECT "orderStageId","orderLineItemId",sum(quantity) qty FROM "StageProgressLog"
      WHERE "organizationId"=${office} GROUP BY "orderStageId","orderLineItemId"
    ),`:Prisma.empty}
    facts AS (
      SELECT o.id, o."createdAt",
        COALESCE(${complete},false) done,
        COALESCE(l.qty>0 AND l.qty=d.pieces,false) delivered,
        (o.deadline < ${new Date(new Date().toISOString().slice(0,10))} AND coalesce(r."showDeadline",true)) late,
        (${q}='' OR l.matches OR strpos(lower(o."poNumber"),lower(${q}))>0
          OR strpos(lower(CASE WHEN r."showBuyerName"=false THEN 'Confidential' ELSE o."buyerName" END),lower(${q}))>0) matches
      FROM "Order" o
      LEFT JOIN lines l ON l."orderId"=o.id LEFT JOIN shipped d ON d."orderId"=o.id
      LEFT JOIN "OrderVisibilityRule" r ON r."organizationId"=o."organizationId" AND r."orderId"=o.id
        AND r.role::text=${ctx.role} AND ${ctx.role!=="OWNER"}
      ${progress?Prisma.sql`LEFT JOIN LATERAL (
        SELECT s.id FROM "OrderStage" s WHERE s."orderId"=o.id AND s."isFinal"=true
        AND (jsonb_typeof(r."visibleStageIds") IS DISTINCT FROM 'array' OR r."visibleStageIds" ? s.id)
        ORDER BY s.sequence,s.id LIMIT 1
      ) f ON true`:Prisma.empty}
      WHERE o."organizationId"=${office} AND o."deletedAt" IS NULL ${scope}
        ${linked?Prisma.sql`AND o.id=${linked}`:Prisma.empty}
    ), eligible AS (
      SELECT * FROM facts WHERE matches ${tab==="active"?Prisma.sql`AND NOT done`:tab==="completed"?Prisma.sql`AND done`:Prisma.empty}
    ), summary AS (
      SELECT (SELECT count(*)::int FROM eligible) total,
        count(*) FILTER(WHERE NOT done)::int active,count(*) FILTER(WHERE done)::int completed,
        count(*) FILTER(WHERE delivered)::int shipped,count(*) FILTER(WHERE NOT done AND late)::int late FROM facts
    )
    SELECT summary.*,p.id FROM summary LEFT JOIN
      (SELECT id,"createdAt" FROM eligible ORDER BY "createdAt" DESC,id DESC LIMIT 10 OFFSET ${(pageNumber(params.page)-1)*10}) p
    ON true ORDER BY p."createdAt" DESC,p.id DESC`);
  return {...rows[0],ids:rows.flatMap(row=>row.id?[row.id]:[])};
}
