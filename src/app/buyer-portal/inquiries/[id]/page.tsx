import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { getBuyerInquiryById } from "@/app/actions/inquiry";
import BuyerInquiryDetailClient from "./BuyerInquiryDetailClient";

export default async function BuyerInquiryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const { id } = await params;
  const res = await getBuyerInquiryById(id);

  if (res.error || !res.data) {
    notFound();
  }

  return (
    <BuyerInquiryDetailClient
      inquiry={res.data}
      currentUserId={session.user.id}
      hasFactoryOrg={!!session.user.organizationId}
      userRole={session.user.role}
    />
  );
}
