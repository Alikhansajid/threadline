import { NextResponse } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2Client } from "@/lib/r2";
import { auth } from "@/auth";

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { filename, contentType, folder = "merchandising" } = body;

    if (!filename || !contentType) {
      return NextResponse.json({ error: "Filename and contentType are required" }, { status: 400 });
    }

    // Ensure folder is safe
    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, "") || "merchandising";

    // Generate a unique object key using timestamp and user ID to avoid collisions
    const objectKey = `${safeFolder}/${session.user.id}/${Date.now()}-${filename.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const bucketName = process.env.R2_BUCKET_NAME || "threadline-assets";

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: objectKey,
      ContentType: contentType,
    });

    // Create a pre-signed URL valid for 5 minutes
    const signedUrl = await getSignedUrl(r2Client, command, { expiresIn: 300 });

    // The public URL where the file can be accessed after upload
    const publicDomain = process.env.R2_PUBLIC_DOMAIN || "";
    const publicUrl = publicDomain ? `${publicDomain.replace(/\/$/, '')}/${objectKey}` : `https://${bucketName}.${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${objectKey}`;

    return NextResponse.json({ signedUrl, publicUrl, objectKey });
  } catch (error: any) {
    console.error("Presign URL Error:", error);
    return NextResponse.json({ error: "Failed to generate presigned URL" }, { status: 500 });
  }
}
