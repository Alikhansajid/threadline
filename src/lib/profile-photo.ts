export async function profilePhoto(source: File) {
  if (!["image/jpeg","image/png","image/webp"].includes(source.type) || source.size > 10 * 1024 * 1024) {
    throw new Error("Choose a JPEG, PNG or WebP up to 10 MB.");
  }
  const bitmap = await createImageBitmap(source);
  try {
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Unable to resize the photo.");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.86));
    if (blob?.type !== "image/webp") throw new Error("This browser cannot save WebP photos.");
    return new File([blob], "profile.webp", { type: blob.type });
  } finally {
    bitmap.close();
  }
}
