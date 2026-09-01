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
    const attachment = await prisma.inquiryAttachment.findUnique({
      where: { id },
      include: {
        inquiry: {
          select: {
            id: true,
            organizationId: true,
            buyerUserId: true,
            buyerEmail: true,
          },
        },
      },
    });

    if (!attachment) {
      return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
    }

    const inquiry = attachment.inquiry;
    const userEmail = session.user.email?.toLowerCase();

    // Check authorization:
    // 1. Factory member belonging to the receiving organization
    const isFactoryMember = session.user.organizationId === inquiry.organizationId;

    // 2. Buyer who created or is linked to the inquiry
    const isBuyerOwner =
      inquiry.buyerUserId === session.user.id ||
      (userEmail && inquiry.buyerEmail.toLowerCase() === userEmail);

    if (!isFactoryMember && !isBuyerOwner) {
      return NextResponse.json({ error: "Access denied to this attachment" }, { status: 403 });
    }

    // Resolve download URL from Cloudflare R2
    const downloadUrl = await getPresignedDownloadUrl({
      key: attachment.r2Key,
      downloadFileName: attachment.fileName,
      expiresIn: 3600, // 1 hour
    });

    const acceptHeader = req.headers.get("accept") || "";
    if (acceptHeader.includes("application/json")) {
      return NextResponse.json({
        id: attachment.id,
        fileName: attachment.fileName,
        fileType: attachment.fileType,
        fileSize: attachment.fileSize,
        downloadUrl,
      });
    }

    return NextResponse.redirect(downloadUrl, 307);
  } catch (error: any) {
    console.error("Inquiry attachment download error:", error);
    return NextResponse.json({ error: error.message || "Failed to retrieve attachment" }, { status: 500 });
  }
}
