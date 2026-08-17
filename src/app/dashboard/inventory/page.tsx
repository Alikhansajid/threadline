import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import InventoryClient from "@/components/InventoryClient";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";

export default async function InventoryPage() {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) redirect("/sign-in");

  const org = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
  });
  if (!org) redirect("/onboarding");

  let fabricItems: any[] = [];
  let yarnItems: any[] = [];

  try {
    const [fItems, yItems] = await Promise.all([
      prisma.fabricInventoryItem.findMany({
        where: { organizationId: org.id, deletedAt: null },
        orderBy: { updatedAt: "desc" },
      }),
      (prisma as any).yarnInventoryItem ? (prisma as any).yarnInventoryItem.findMany({
        where: { organizationId: org.id },
        select: {
          id: true,
          yarnCount: true,
          composition: true,
          color: true,
          lotNumber: true,
          supplier: true,
          pricePerBag: true,
          quantityKg: true,
          reorderLevelKg: true,
          notes: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
      }) : Promise.resolve([]),
    ]);
    fabricItems = fItems;
    yarnItems = yItems;
  } catch (err) {
    console.error("Error fetching inventory items:", err);
  }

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
    pricePerBag: item.pricePerBag ?? item.pricePerKg ?? null,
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
        initialFabricItems={initialFabricItems}
        initialYarnItems={initialYarnItems}
      />
    </Suspense>
  );
}
