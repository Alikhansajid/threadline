import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getBuyerInquiries } from "@/app/actions/inquiry";
import BuyerInquiriesClient from "./BuyerInquiriesClient";
import { getOrCreateBuyerContext } from "@/lib/buyer-context";

export default async function BuyerInquiriesPage({searchParams}:{searchParams:Promise<import("@/lib/paging").ListParams>}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const { buyerProfile, organization } = await getOrCreateBuyerContext(
    session.user.id,
    session.user.organizationId
  );

  if (!buyerProfile || !buyerProfile.companyName) {
    redirect("/buyer/onboarding");
  }

  const inquiriesRes = await getBuyerInquiries(await searchParams);
  const inquiries = inquiriesRes.data || [];

  if(!inquiriesRes.metrics)return <p role="alert">Could not load inquiries. Refresh to retry.</p>;
  return (
    <BuyerInquiriesClient
      metrics={inquiriesRes.metrics} matches={inquiriesRes.matches}
      initialInquiries={inquiries}
      buyerProfile={{
        id: buyerProfile.id,
        userId: buyerProfile.userId,
        email: buyerProfile.email,
        companyName: buyerProfile.companyName || "",
        firstName: buyerProfile.firstName || "",
        lastName: buyerProfile.lastName || "",
      }}
      hasFactoryOrg={!!session.user.organizationId}
      userRole={session.user.role}
      orgName={organization?.name}
    />
  );
}
