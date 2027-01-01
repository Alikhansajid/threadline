import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const params = new URL(request.url).searchParams;
    const limit = Number(params.get("limit") ?? 20);
    const after = params.get("after");
    if (!Number.isInteger(limit) || limit < 1 || limit > 50 || (after !== null && !/^[A-Za-z0-9_-]{1,128}$/.test(after))) {
      return NextResponse.json({ error: "Invalid page" }, { status: 400 });
    }
    const memberships = await prisma.orgMembership.findMany({
      where: {
        userId: session.user.id,
        deletedAt: null, user: { deletedAt: null },
        ...(after ? { id: { gt: after } } : {}),
      },
      select: {
        id: true, role: true, organizationId: true,
        organization: {
          select: {
            id: true,
            name: true,
            location: true,
          },
        },
      },
      orderBy: { id: "asc" }, take: limit + 1,
    });

    const workspaces = memberships.slice(0, limit).map((m) => ({
      organizationId: m.organizationId,
      name: m.organization.name,
      location: m.organization.location,
      role: m.role,
    }));

    return NextResponse.json({ workspaces, next: memberships.length > limit ? memberships[limit - 1].id : null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    console.error(JSON.stringify({event:"workspaces.failed"}));
    return NextResponse.json(
      { error: "Failed to fetch workspaces" },
      { status: 500 }
    );
  }
}
