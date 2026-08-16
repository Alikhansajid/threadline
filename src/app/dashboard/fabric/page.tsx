import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import FabricClient from "@/components/FabricClient";

export default async function FabricPage() {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) redirect("/sign-in");

  const org = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
  });
  if (!org) redirect("/onboarding");

  const fabricItems = await prisma.fabricInventoryItem.findMany({
    where: { organizationId: org.id },
    orderBy: { updatedAt: "desc" },
  });

  const initialItems = fabricItems.map(item => ({
    id: item.id,
    fabricType: item.fabricType,
    gsm: item.gsm,
    color: item.color,
    quantityMeters: item.quantityMeters,
    updatedAt: item.updatedAt,
  }));

  return <FabricClient initialItems={initialItems} />;
}
