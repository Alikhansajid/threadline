import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const PYTHON_AI_URL = process.env.PYTHON_AI_SERVICE_URL!;
const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET!;

export async function POST(request: NextRequest) {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Resolve organizationId server-side — never from the client
  const organization = await prisma.organization.findUnique({
    where: { clerkOrgId: orgId },
    select: { id: true },
  });
  if (!organization) {
    return NextResponse.json(
      { error: "Organization not found" },
      { status: 404 }
    );
  }

  let body: { message?: string; conversationHistory?: unknown[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  const { message, conversationHistory = [] } = body;

  if (!message || typeof message !== "string") {
    return NextResponse.json(
      { error: "Message is required" },
      { status: 400 }
    );
  }

  // Forward to Python service with verified org ID in headers
  try {
    const response = await fetch(`${PYTHON_AI_URL}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-organization-id": organization.id,
        "x-internal-secret": INTERNAL_SECRET,
      },
      body: JSON.stringify({
        message,
        conversation_history: conversationHistory,
      }),
    });

    if (!response.ok) {
      console.error(
        "AI service error:",
        response.status,
        await response.text()
      );
      return NextResponse.json(
        { error: "AI service unavailable" },
        { status: 503 }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (err) {
    console.error("AI service connection error:", err);
    return NextResponse.json(
      { error: "AI service unavailable" },
      { status: 503 }
    );
  }
}
