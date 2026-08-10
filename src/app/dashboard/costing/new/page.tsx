import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import CostingForm from "@/components/CostingForm";

export default async function NewCostingSheetPage() {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) redirect("/sign-in");

  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
  });

  if (!organization) redirect("/onboarding");

  return <CostingForm organizationName={organization.name} />;
}
