import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import CostingForm from "@/components/costing/CostingForm";
import ConvertToInvoiceButton from "@/components/costing/ConvertToInvoiceButton";

export default async function EditCostingPage({ params }: { params: { id: string } }) {
  const { userId, orgId } = await auth();
  if (!userId) redirect("/sign-in");
  if (!orgId) redirect("/onboarding");

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });
  if (!organization) redirect("/onboarding");

  const costingSheet = await prisma.costingSheet.findUnique({
    where: {
      id: params.id,
      organizationId: organization.id,
    }
  });

  if (!costingSheet) {
    redirect("/dashboard/costing");
  }

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
            {costingSheet.sheetNumber}
            <span className="px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded-full border border-slate-200">
              {costingSheet.status}
            </span>
          </h2>
          <p className="text-slate-500">Edit and update your costing values.</p>
        </div>
        
        {costingSheet.status !== "CONVERTED" && (
          <ConvertToInvoiceButton 
            costingSheetId={costingSheet.id}
            salePriceUSD={costingSheet.salePriceUSD || 0}
            ddpPriceUSD={costingSheet.ddpPriceUSD || 0}
            quantity={costingSheet.quantity}
            customerName={costingSheet.customerName}
          />
        )}
      </div>

      <CostingForm initialData={costingSheet} />
    </div>
  );
}
