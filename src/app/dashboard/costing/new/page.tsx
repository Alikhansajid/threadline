import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import CostingForm from "@/components/costing/CostingForm";

export default async function NewCostingPage() {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) redirect("/sign-in");

  const organization = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
  });
  if (!organization) redirect("/onboarding");

  return (
    <div className="w-full">
      <CostingForm />
    </div>
  );
}
