import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import NewInquiryClient from "./NewInquiryClient";
import { getOrCreateBuyerContext } from "@/lib/buyer-context";

export default async function NewInquiryPage({
  searchParams,
}: {
  searchParams: Promise<{ draftId?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  const { buyerProfile, organization } = await getOrCreateBuyerContext(
    session.user.id,
    session.user.organizationId
  );

  if (!buyerProfile || !buyerProfile.companyName) {
    redirect("/buyer/onboarding");
  }

  const { draftId } = await searchParams;

  // Available partner factories
  const email = session.user.email?.toLowerCase();
  const [linkedAccess, existingInquiries] = await Promise.all([
    prisma.orderBuyerAccess.findMany({
      where: {
        OR: [
          { buyerUserId: session.user.id },
          ...(email ? [{ buyerEmail: email }] : []),
        ],
      },
      include: { organization: true },
    }),
    prisma.inquiry.findMany({
      where: {
        OR: [
          { buyerUserId: session.user.id },
          ...(email ? [{ buyerEmail: email }] : []),
        ],
      },
      select: {
        organization: {
          select: { id: true, name: true, location: true, productType: true },
        },
      },
    }),
  ]);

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

  for (const inq of existingInquiries) {
    if (inq.organization) {
      orgMap.set(inq.organization.id, {
        id: inq.organization.id,
        name: inq.organization.name,
        location: inq.organization.location || "Export Factory",
        productType: inq.organization.productType || "Apparel & Garments",
      });
    }
  }

  // Strictly prevent self-selection: if user belongs to an organization, delete it from partner map
  if (session.user.organizationId) {
    orgMap.delete(session.user.organizationId);
  }

  // Fallback / all factories if buyer hasn't placed orders or sent inquiries yet
  if (orgMap.size === 0) {
    const allOrgs = await prisma.organization.findMany({
      where: session.user.organizationId
        ? { id: { not: session.user.organizationId } }
        : undefined,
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

  let draftInquiry: import("@prisma/client").Prisma.InquiryGetPayload<{include:{styles:true;attachments:true;recipients:true}}> | null = null;
  if (draftId) {
    draftInquiry = await prisma.inquiry.findUnique({
      where: { id: draftId },
      include: { styles: true, attachments: true, recipients: true },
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
      hasFactoryOrg={!!session.user.organizationId}
      userRole={session.user.role}
      orgName={organization?.name}
    />
  );
}
