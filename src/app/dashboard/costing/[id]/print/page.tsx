import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import PrintCostingClient from "./PrintCostingClient";

export default async function PrintCostingPage({ params }: { params: { id: string } }) {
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

  return <PrintCostingClient costingSheet={costingSheet} organization={organization} />;
}
