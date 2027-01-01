import { ServerPager } from "@/components/ServerPager";
import { containsText, textParam, pageNumber, windowFor, type ListParams } from "@/lib/paging";
import { getOrgContext } from "@/lib/auth-helpers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import InventoryClient from "@/components/InventoryClient";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";

export default async function InventoryPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const { organization: org, isOwner } = await getOrgContext();
  if (!isOwner) redirect("/dashboard");
  const params=await searchParams;
  const yarn=params.tab==="yarn";
  const page=pageNumber(params.page);
  const q=textParam(params.q);
  const match=containsText(q);
  const fabric={organizationId:org.id,deletedAt:null};
  const where={...fabric,...(q?{OR:[{fabricType:match},{color:match}]}:{})};
  const [fabricItems,matchedFabric,stats,low,yarnStats,results]=await Promise.all([
    yarn?[]:prisma.fabricInventoryItem.findMany({where,...windowFor(page),orderBy:[{updatedAt:"desc"},{id:"desc"}]}),
    yarn?0:prisma.fabricInventoryItem.count({where}),
    prisma.fabricInventoryItem.aggregate({where:fabric,_count:true,_sum:{quantityMeters:true}}),
    prisma.fabricInventoryItem.count({where:{...fabric,quantityMeters:{lt:50}}}),
    prisma.$queryRaw<{total:number;low:number;value:number}[]>`SELECT count(*)::int total,
      count(*) FILTER (WHERE "quantityKg"<="reorderLevelKg")::int low,
      coalesce(sum("quantityKg"/45.36*"pricePerBag"),0)::float8 value
      FROM "YarnInventoryItem" WHERE "organizationId"=${org.id}`,
    yarn?prisma.$queryRaw<{id:string|null;matched:number}[]>`
      WITH filtered AS (SELECT id,"quantityKg"<="reorderLevelKg" urgent,"updatedAt"
        FROM "YarnInventoryItem" WHERE "organizationId"=${org.id}
        AND (${q}='' OR strpos(lower(concat_ws(chr(10),"yarnCount",composition,color,"lotNumber",supplier)),lower(${q}))>0))
      SELECT id,matched FROM (SELECT count(*)::int matched FROM filtered) c
      LEFT JOIN (SELECT * FROM filtered ORDER BY urgent DESC,"updatedAt" DESC,id DESC LIMIT 10 OFFSET ${(page-1)*10}) p ON true
      ORDER BY urgent DESC,"updatedAt" DESC,id DESC`:[]
  ]);
  const ids=results.flatMap(r=>r.id?[r.id]:[]);
  const yarnItems=ids.length?(await prisma.yarnInventoryItem.findMany({where:{organizationId:org.id,id:{in:ids}}}))
    .sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id)):[];
  const initialFabricItems = fabricItems.map((item) => ({
    id: item.id,
    fabricType: item.fabricType,
    gsm: item.gsm,
    color: item.color,
    quantityMeters: item.quantityMeters,
    updatedAt: item.updatedAt,
  }));

  const initialYarnItems = yarnItems.map((item) => ({
    id: item.id,
    yarnCount: item.yarnCount,
    composition: item.composition,
    color: item.color,
    lotNumber: item.lotNumber,
    supplier: item.supplier,
    pricePerBag: item.pricePerBag,
    quantityKg: item.quantityKg,
    reorderLevelKg: item.reorderLevelKg,
    notes: item.notes,
    updatedAt: item.updatedAt,
  }));

  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
        </div>
      }
    >
      <InventoryClient
        totals={{fabric:stats._count,meters:stats._sum.quantityMeters??0,low,yarn:yarnStats[0]}}
        initialFabricItems={initialFabricItems}
        initialYarnItems={initialYarnItems}
      />
      <ServerPager total={yarn?results[0].matched:matchedFabric} label={yarn?"yarn lots":"fabrics"}/>
    </Suspense>
  );
}
