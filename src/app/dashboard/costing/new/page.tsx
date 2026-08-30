import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import CostingForm from "@/components/costing/CostingForm";

export default async function NewCostingPage({
  searchParams,
}: {
  searchParams: Promise<{
    inquiryId?: string;
    customer?: string;
    style?: string;
    qty?: string;
  }>;
}) {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) redirect("/sign-in");

  const organization = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
  });
  if (!organization) redirect("/onboarding");

  const { inquiryId, customer, style, qty } = await searchParams;

  const initialData = inquiryId
    ? {
        inquiryId,
        customerName: customer || "",
        styleCode: style || "",
        quantity: qty ? parseInt(qty) : 1000,
      }
    : null;

  return (
    <div className="w-full">
      <CostingForm initialData={initialData} />
    </div>
  );
}
