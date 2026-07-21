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
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/80 backdrop-blur-[3px] border border-slate-200 rounded-2xl">
          <div className="bg-white border border-slate-200 p-8 rounded-2xl max-w-md text-center space-y-4 shadow-lg">
            <h2 className="text-xl font-bold text-slate-900">Fabric Inventory is available on the Pro plan</h2>
            <p className="text-slate-500 text-sm">Track fabric rolls, GSM, color codes, and manage your raw material pipeline effortlessly.</p>
            <Link href="/dashboard/billing" className="inline-block bg-blue-600 text-white font-semibold px-6 py-2.5 rounded-lg shadow-sm hover:bg-blue-700 transition-colors">
              Upgrade to Pro — $99/mo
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
