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
    if (!organizationId) {
      return NextResponse.json({ count: 0 });
    }

    const count = await prisma.inquiry.count({
      where: {
        organizationId,
        status: "SUBMITTED",
      },
    });

    return NextResponse.json({ count });
  } catch (error: any) {
    console.error("Fetch inquiry count error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch inquiry count", count: 0 },
      { status: 500 }
    );
  }
}
