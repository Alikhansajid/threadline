import { orderScope } from "@/lib/order-scope";
import { getOrgContext } from "@/lib/auth-helpers";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getPresignedDownloadUrl } from "@/lib/r2";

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

    if (document.order.deletedAt || document.order.organizationId !== document.organizationId) {
      return NextResponse.json({ error: "Document unavailable" }, { status: 404 });
    }
    const isFactoryMember = session.user.organizationId === document.organizationId &&
      !!session.user.role && session.user.role !== "BUYER" && session.user.role !== "PRODUCTION_DEPARTMENT" &&
      !!await prisma.order.findFirst({
        where: { id: document.orderId, ...orderScope(await getOrgContext()) }, select: { id: true },
      });
    const isAuthorizedBuyer = document.order.buyerAccess.some(access =>
      access.organizationId === document.organizationId &&
      access.buyerUserId === session.user.id && access.status === "ACCEPTED"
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
  } catch (error) {
    console.error("Document download error:", error);
    return NextResponse.json({ error: "Failed to retrieve document" }, { status: 500 });
  }
}
