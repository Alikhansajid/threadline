import { log } from "@/lib/observability";
import { cachedCount } from "@/lib/runtime-store";
import { getOrgContext } from "@/lib/auth-helpers";
import { inquiryScope } from "@/lib/order-scope";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const organizationId = session.user.organizationId;
    if (!organizationId || !await prisma.orgMembership.findFirst({
      where: { organizationId, userId: session.user.id, deletedAt: null, user: { deletedAt: null },
        role: { in: ["OWNER", "MARKETING_DEPARTMENT"] } },
    })) {
      return NextResponse.json({ count: 0 });
    }

    const context = await getOrgContext();
    const where = { ...inquiryScope(context), status: "SUBMITTED" as const };
    const count = await cachedCount([context.userId, where], () => prisma.inquiry.count({ where }));

    return NextResponse.json({ count });
  } catch {
    log("inquiries.count_failed", "error");
    return NextResponse.json(
      { error: "Failed to fetch inquiry count", count: 0 },
      { status: 500 }
    );
  }
}
