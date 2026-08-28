import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const memberships = await prisma.orgMembership.findMany({
      where: {
        userId: session.user.id,
        deletedAt: null,
      },
      include: {
        organization: {
          select: {
            id: true,
            name: true,
            location: true,
            productType: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const workspaces = memberships.map((m) => ({
      organizationId: m.organizationId,
      name: m.organization.name,
      location: m.organization.location,
      role: m.role,
    }));

    return NextResponse.json({ workspaces });
  } catch (error: any) {
    console.error("Fetch workspaces error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch workspaces" },
      { status: 500 }
    );
  }
}
