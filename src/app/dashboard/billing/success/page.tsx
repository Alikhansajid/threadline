import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SuccessClient } from "./SuccessClient";

export default async function BillingSuccessPage(props: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) redirect("/sign-in");

  const searchParams = await props.searchParams;
  const planParam = searchParams.plan === "yearly" ? "yearly" : "monthly";

  const [organization, user] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: session.user.organizationId },
      include: { subscription: true },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { firstName: true, lastName: true, email: true },
    }),
  ]);

  if (!organization) redirect("/onboarding");

  const userName =
    `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
    user?.email ||
    "Account Owner";

  return (
    <SuccessClient
      organizationName={organization.name}
      userEmail={user?.email || session.user.email || ""}
      userName={userName}
      plan={planParam}
      subscriptionStatus={organization.subscription?.status || "ACTIVE"}
      currentPeriodEnd={
        organization.subscription?.currentPeriodEnd
          ? organization.subscription.currentPeriodEnd.toISOString()
          : null
      }
    />
  );
}
