import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { isR2Configured, uploadBufferToR2, getPresignedDownloadUrl } from "@/lib/r2";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const folder = (formData.get("folder") as string) || "documents";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, "") || "documents";
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const safeFilename = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const uniqueName = `${Date.now()}-${safeFilename}`;
    const objectKey = `${safeFolder}/${session.user.id}/${uniqueName}`;
    const fileType = file.type || "application/octet-stream";

    // ─── 1. Upload to Cloudflare R2 if configured ───
    if (isR2Configured()) {
      try {
        const { key, publicUrl } = await uploadBufferToR2({
          buffer,
          key: objectKey,
          contentType: fileType,
          metadata: {
            uploadedByUserId: session.user.id,
            originalName: file.name,
          },
        });

        // Also generate a presigned download URL for instant client preview
        const signedDownloadUrl = await getPresignedDownloadUrl({
          key,
          downloadFileName: file.name,
          expiresIn: 86400, // 24 hours
        });

        return NextResponse.json({
          success: true,
          storage: "r2",
          r2Key: key,
          url: signedDownloadUrl || publicUrl,
          publicUrl,
          fileName: file.name,
          fileSize: file.size,
          fileType,
        });
      } catch (r2Error: any) {
        console.error("Cloudflare R2 upload error, attempting local fallback:", r2Error);
      }
    }

    // ─── 2. Fallback to local storage if R2 is not configured / failed ───
    const relativeKey = `${safeFolder}/${uniqueName}`;
    const uploadsDir = path.join(process.cwd(), "public", "uploads", safeFolder);
    await mkdir(uploadsDir, { recursive: true });

    const filePath = path.join(uploadsDir, uniqueName);
    await writeFile(filePath, buffer);

    const localUrl = `/uploads/${relativeKey}`;

    return NextResponse.json({
      success: true,
      storage: "local",
      r2Key: relativeKey,
      url: localUrl,
      fileName: file.name,
      fileSize: file.size,
      fileType,
    });
  } catch (error: any) {
    console.error("File upload error:", error);
    return NextResponse.json({ error: error.message || "Failed to upload file" }, { status: 500 });
  }
}
