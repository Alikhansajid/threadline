import { prisma } from "@/lib/prisma";

export async function getOrCreateBuyerContext(userId: string, organizationId?: string | null) {
  let buyerProfile = await prisma.buyerProfile.findUnique({
    where: { userId },
  });

  let organization = null;
  if (organizationId) {
    organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true, location: true, productType: true },
    });
  }

  // If user belongs to an organization but doesn't have a completed buyer profile yet,
  // automatically create/update one using their organization details so they can seamlessly use Buyer Mode.
  if ((!buyerProfile || !buyerProfile.companyName) && organization) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, firstName: true, lastName: true },
    });

    if (user) {
      buyerProfile = await prisma.buyerProfile.upsert({
        where: { userId },
        create: {
          userId,
          email: user.email,
          firstName: user.firstName || "",
          lastName: user.lastName || "",
          companyName: organization.name,
          location: organization.location || "",
          businessType: organization.productType || "Garment Manufacturer & Sourcing",
        },
        update: {
          companyName: buyerProfile?.companyName || organization.name,
          location: buyerProfile?.location || organization.location || "",
          businessType: buyerProfile?.businessType || organization.productType || "Garment Manufacturer & Sourcing",
        },
      });
    }
  }

  return { buyerProfile, organization };
}
