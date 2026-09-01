import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getPresignedDownloadUrl, isR2Configured } from "@/lib/r2";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const document = await prisma.orderDocument.findUnique({
      where: { id },
      include: {
        order: {
          include: {
            buyerAccess: true,
          },
        },
      },
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    // Check authorization:
    // 1. Factory member belonging to the organization that owns the order
    const isFactoryMember = session.user.organizationId === document.organizationId;

    // 2. Buyer with granted access to this order
    const userEmail = session.user.email?.toLowerCase();
    const isAuthorizedBuyer = document.order.buyerAccess.some(
      (access) =>
        access.buyerUserId === session.user.id ||
        (userEmail && access.buyerEmail.toLowerCase() === userEmail)
    );

    if (!isFactoryMember && !isAuthorizedBuyer) {
      return NextResponse.json({ error: "Access denied to this document" }, { status: 403 });
    }

    // Resolve download URL from Cloudflare R2
    const downloadUrl = await getPresignedDownloadUrl({
      key: document.r2Key,
      downloadFileName: document.fileName,
      expiresIn: 3600, // 1 hour
    });

    // If request asks for JSON, return metadata & url
    const acceptHeader = req.headers.get("accept") || "";
    if (acceptHeader.includes("application/json")) {
      return NextResponse.json({
        id: document.id,
        fileName: document.fileName,
        downloadUrl,
        uploadedAt: document.uploadedAt,
      });
    }

    // Otherwise redirect browser to download/preview URL
    return NextResponse.redirect(downloadUrl, 307);
  } catch (error: any) {
    console.error("Document download error:", error);
    return NextResponse.json({ error: error.message || "Failed to retrieve document" }, { status: 500 });
  }
}
