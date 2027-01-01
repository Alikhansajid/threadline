import { commercialScope } from "@/lib/commercial-scope";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import PrintCostingClient from "./PrintCostingClient";

export default async function PrintCostingPage({ params }: { params: Promise<{ id: string }> }) {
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

  return <PrintCostingClient costingSheet={costingSheet} organization={organization} />;
}
