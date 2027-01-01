import "server-only";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    (process.env.R2_BUCKET_NAME || "threadline-assets")
  );
}

export const r2Client = new S3Client({
  region: "auto",
  requestHandler: { connectionTimeout: 5000, requestTimeout: 60000, throwOnRequestTimeout: true },
  endpoint: `https://${process.env.R2_ACCOUNT_ID || "dummy"}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
  },
});

export const R2_BUCKET_NAME = process.env.R2_BUCKET_NAME || "threadline-assets";

/**
 * Upload a raw buffer or Uint8Array directly to Cloudflare R2 bucket.
 */
export async function uploadBufferToR2({
  buffer,
  key,
  contentType,
  metadata,
}: {
  buffer: Buffer | Uint8Array;
  key: string;
  contentType?: string;
  metadata?: Record<string, string>;
}): Promise<{ key: string; publicUrl: string; bucket: string }> {
  if (!isR2Configured()) {
    throw new Error("Cloudflare R2 is not fully configured with environment variables.");
  }

  const cleanKey = key.replace(/^\/+/, "");
  const command = new PutObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: cleanKey,
    Body: buffer,
    ContentType: contentType || "application/octet-stream",
    Metadata: metadata,
  });

  await r2Client.send(command);

  const publicUrl = getR2PublicUrl(cleanKey);
  return {
    key: cleanKey,
    publicUrl,
    bucket: R2_BUCKET_NAME,
  };
}

/**
 * Generate a pre-signed PUT URL allowing a browser client to upload directly to R2.
 */
export async function getPresignedUploadUrl({
  key,
  contentType,
  expiresIn = 300, // 5 minutes default
}: {
  key: string;
  contentType: string;
  expiresIn?: number;
}): Promise<{ signedUrl: string; key: string; publicUrl: string }> {
  if (!isR2Configured()) {
    throw new Error("Cloudflare R2 is not fully configured with environment variables.");
  }

  const cleanKey = key.replace(/^\/+/, "");
  const command = new PutObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: cleanKey,
    ContentType: contentType,
  });

  const signedUrl = await getSignedUrl(r2Client, command, { expiresIn });
  const publicUrl = getR2PublicUrl(cleanKey);

  return {
    signedUrl,
    key: cleanKey,
    publicUrl,
  };
}

/**
 * Generate a pre-signed GET URL for securely downloading/viewing private objects in R2.
 */
export async function getPresignedDownloadUrl({
  key,
  downloadFileName,
  expiresIn = 3600, // 1 hour default
}: {
  key: string;
  downloadFileName?: string;
  expiresIn?: number;
}): Promise<string> {
  if (!isR2Configured()) {
    // If not configured, check if key is already an HTTP URL
    if (key.startsWith("http://") || key.startsWith("https://") || key.startsWith("/")) {
      return key;
    }
    return `/uploads/${key}`;
  }

  const cleanKey = key.replace(/^\/+/, "");
  const command = new GetObjectCommand({
    Bucket: R2_BUCKET_NAME,
    Key: cleanKey,
    ResponseContentDisposition: downloadFileName
      ? `inline; filename="${encodeURIComponent(downloadFileName)}"`
      : undefined,
  });

  return await getSignedUrl(r2Client, command, { expiresIn });
}

/**
 * Resolve public CDN/Worker URL or direct storage URL for a given object key.
 */
export function getR2PublicUrl(key: string): string {
  const cleanKey = key.replace(/^\/+/, "");
  const publicDomain = process.env.R2_PUBLIC_DOMAIN;
  if (publicDomain) {
    const trimmed = publicDomain.replace(/\/+$/, "");
    return `${trimmed}/${cleanKey}`;
  }
  return `https://${R2_BUCKET_NAME}.${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${cleanKey}`;
}

/**
 * Delete an object from Cloudflare R2 bucket.
 */
export async function deleteFromR2(key: string): Promise<boolean> {
  if (!isR2Configured()) {
    return false;
  }

  try {
    const cleanKey = key.replace(/^\/+/, "");
    const command = new DeleteObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: cleanKey,
    });
    await r2Client.send(command);
    return true;
  } catch (err) {
    console.error(`Failed to delete object from R2 (${key}):`, err);
    return false;
  }
}
