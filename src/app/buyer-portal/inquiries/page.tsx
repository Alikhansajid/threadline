import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import BuyerInquiriesClient from "./BuyerInquiriesClient";

export default async function BuyerInquiriesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const buyerProfile = await prisma.buyerProfile.findUnique({
    where: { userId: session.user.id },
  });

  if (!buyerProfile || !buyerProfile.companyName) {
    redirect("/buyer/onboarding");
  }

  const email = session.user.email?.toLowerCase();
  const inquiries = await prisma.inquiry.findMany({
    where: {
      OR: [
        { buyerUserId: session.user.id },
        ...(email ? [{ buyerEmail: email }] : []),
      ],
    },
    include: {
      organization: {
        select: { id: true, name: true, location: true, productType: true },
      },
      styles: true,
      approvalSnapshots: {
        orderBy: { approvedAt: "desc" },
        take: 1,
      },
      activityEvents: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <BuyerInquiriesClient
      initialInquiries={inquiries}
      buyerProfile={{
        id: buyerProfile.id,
        userId: buyerProfile.userId,
        email: buyerProfile.email,
        companyName: buyerProfile.companyName || "",
        firstName: buyerProfile.firstName || "",
        lastName: buyerProfile.lastName || "",
      }}
    />
  );
}
