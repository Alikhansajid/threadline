import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import FabricClient from "@/components/FabricClient";

export default async function FabricPage() {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");
  if (!orgId) redirect("/onboarding");

  const org = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!org) redirect("/onboarding");

  const fabricItems = await prisma.fabricInventoryItem.findMany({
    where: { organizationId: org.id },
    orderBy: { updatedAt: "desc" },
  });

  // Map to matching shape for client component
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
