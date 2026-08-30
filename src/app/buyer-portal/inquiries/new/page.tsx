import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import NewInquiryClient from "./NewInquiryClient";

export default async function NewInquiryPage({
  searchParams,
}: {
  searchParams: Promise<{ draftId?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const buyerProfile = await prisma.buyerProfile.findUnique({
    where: { userId: session.user.id },
  });

  if (!buyerProfile || !buyerProfile.companyName) {
    redirect("/buyer/onboarding");
  }

  const { draftId } = await searchParams;

  // Available partner factories
  const email = session.user.email?.toLowerCase();
  const linkedAccess = await prisma.orderBuyerAccess.findMany({
    where: {
      OR: [
        { buyerUserId: session.user.id },
        ...(email ? [{ buyerEmail: email }] : []),
      ],
    },
    include: { organization: true },
  });

  const orgMap = new Map<string, { id: string; name: string; location: string; productType: string }>();
  for (const item of linkedAccess) {
    if (item.organization) {
      orgMap.set(item.organization.id, {
        id: item.organization.id,
        name: item.organization.name,
        location: item.organization.location || "Export Factory",
        productType: item.organization.productType || "Apparel & Garments",
      });
    }
  }

  // Fallback / all factories if buyer hasn't placed orders yet
  if (orgMap.size === 0) {
    const allOrgs = await prisma.organization.findMany({
      select: { id: true, name: true, location: true, productType: true },
      take: 20,
    });
    for (const org of allOrgs) {
      orgMap.set(org.id, {
        id: org.id,
        name: org.name,
        location: org.location || "Export Factory",
        productType: org.productType || "Apparel & Garments",
      });
    }
  }

  const availableFactories = Array.from(orgMap.values());

  let draftInquiry: any = null;
  if (draftId) {
    draftInquiry = await prisma.inquiry.findUnique({
      where: { id: draftId },
      include: { styles: true, attachments: true },
    });
    if (draftInquiry && draftInquiry.buyerUserId !== session.user.id) {
      draftInquiry = null;
    }
  }

  return (
    <NewInquiryClient
      availableFactories={availableFactories}
      draftInquiry={draftInquiry}
      buyerProfile={{
        id: buyerProfile.id,
        companyName: buyerProfile.companyName || "",
        firstName: buyerProfile.firstName || "",
        lastName: buyerProfile.lastName || "",
        email: buyerProfile.email,
        country: buyerProfile.country || "",
      }}
    />
  );
}
