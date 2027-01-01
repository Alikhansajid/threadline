import { commercialScope } from "@/lib/commercial-scope";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import CostingForm from "@/components/costing/CostingForm";
import ConvertToInvoiceButton from "@/components/costing/ConvertToInvoiceButton";

export default async function EditCostingPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) redirect("/sign-in");

  const { id } = await params;

  const organization = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
  });
  if (!organization) redirect("/onboarding");

  const costingSheet = await prisma.costingSheet.findUnique({
    where: {
      id,
      ...(await commercialScope()).costing,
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
