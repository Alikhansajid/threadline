import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getOrgContextWithRole } from "@/lib/auth-helpers";
import { getSharedOrdersForBuyer } from "@/app/actions/buyer";
import { BuyerModeClient } from "@/components/BuyerModeClient";

export const dynamic = "force-dynamic";

export default async function BuyerModePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");
  if (!session.user.organizationId) redirect("/onboarding");

  // Single shared Buyer Portal implementation for both standalone buyers and factory organizations in Buyer Mode
  redirect("/buyer-portal");
}

