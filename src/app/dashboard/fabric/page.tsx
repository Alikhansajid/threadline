import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import FabricClient from "@/components/FabricClient";
import { getSubscriptionAccess } from "@/lib/subscription-gate";
import { getPlanLimits } from "@/lib/plan-limits";
import Link from "next/link";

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

  const subAccess = await getSubscriptionAccess(org.id);
  const limits = getPlanLimits(subAccess.plan || "STARTER");

  if (!limits.fabricInventory) {
    return (
      <div className="relative h-[calc(100vh-10rem)] overflow-hidden rounded-2xl">
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#081027]/70 backdrop-blur-[3px] border border-white/5 rounded-2xl">
          <div className="bg-[#171f36] border border-white/10 p-8 rounded-2xl max-w-md text-center space-y-4 shadow-2xl">
            <h2 className="text-xl font-bold text-white">Fabric Inventory is available on Growth and Scale plans</h2>
            <p className="text-[#7F89AC] text-sm">Track fabric rolls, GSM, color codes, and manage your raw material pipeline effortlessly.</p>
            <Link href="/dashboard/billing" className="inline-block bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white font-semibold px-6 py-2.5 rounded-lg shadow-lg hover:opacity-90 transition-opacity">
              Upgrade to Growth — $89/mo
            </Link>
          </div>
        </div>
        <div className="opacity-40 pointer-events-none select-none h-full">
           <FabricClient initialItems={initialItems} />
        </div>
      </div>
    );
  }

  return <FabricClient initialItems={initialItems} />;
}
