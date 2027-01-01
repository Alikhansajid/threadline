import { log } from "@/lib/observability";
import { allowRequest } from "@/lib/runtime-store";
import { NextResponse } from "next/server";
import { isR2Configured, getPresignedUploadUrl } from "@/lib/r2";
import { auth } from "@/auth";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!await allowRequest("upload", session.user.id, 60)) {
      return NextResponse.json({ error: "Please retry in a minute." }, { status: 429, headers: { "Retry-After": "60" } });
    }

    if (!isR2Configured()) {
      return NextResponse.json(
        { error: "Cloudflare R2 storage is not configured on the server." },
        { status: 503 }
      );
    }

    const body = await req.json();
    const { filename, contentType, folder = "documents" } = body;

    if (!filename || !contentType) {
      return NextResponse.json({ error: "Filename and contentType are required" }, { status: 400 });
    }

    // Ensure folder is safe
    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, "") || "documents";

    // Generate a unique object key using user ID and timestamp
    const objectKey = `${safeFolder}/${session.user.id}/${Date.now()}-${filename.replace(/[^a-zA-Z0-9.-]/g, "_")}`;

    const { signedUrl, publicUrl, key } = await getPresignedUploadUrl({
      key: objectKey,
      contentType,
      expiresIn: 300, // 5 minutes
    });

    return NextResponse.json({
      signedUrl,
      publicUrl,
      objectKey: key,
      r2Key: key,
    });
  } catch {
    log("upload.presign_failed", "error");
    return NextResponse.json({ error: "Failed to generate presigned URL" }, { status: 500 });
  }
}
