import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import InventoryClient from "@/components/InventoryClient";

export default async function InventoryPage() {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) redirect("/sign-in");

  const org = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
  });
  if (!org) redirect("/onboarding");

  const [fabricItems, yarnItems] = await Promise.all([
    prisma.fabricInventoryItem.findMany({
      where: { organizationId: org.id, deletedAt: null },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.yarnInventoryItem.findMany({
      where: { organizationId: org.id },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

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
    pricePerKg: item.pricePerKg,
    quantityKg: item.quantityKg,
    reorderLevelKg: item.reorderLevelKg,
    notes: item.notes,
    updatedAt: item.updatedAt,
  }));

  return (
    <InventoryClient
      initialFabricItems={initialFabricItems}
      initialYarnItems={initialYarnItems}
    />
  );
}
