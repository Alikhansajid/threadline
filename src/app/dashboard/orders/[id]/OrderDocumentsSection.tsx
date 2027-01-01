"use client";

import { confirmAction } from "@/lib/confirm-action";
import { useState, useRef } from "react";
import { FileText, UploadCloud, Download, Trash2, Loader2, FileSpreadsheet, FileImage, FileCheck } from "lucide-react";
import { toast } from "react-hot-toast";
import { uploadOrderDocument, deleteOrderDocument } from "@/app/actions/documents";

interface OrderDocumentItem {
  id: string;
  fileName: string;
  r2Key: string;
  uploadedAt: Date | string;
}

interface Props {
  orderId: string;
  initialDocuments: OrderDocumentItem[];
  canManage: boolean;
}

function getFileIcon(fileName: string) {
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (["jpg", "jpeg", "png", "webp", "gif", "svg"].includes(ext || "")) {
    return <FileImage className="w-4 h-4 text-emerald-600" />;
  }
  if (["xls", "xlsx", "csv"].includes(ext || "")) {
    return <FileSpreadsheet className="w-4 h-4 text-teal-600" />;
  }
  if (["pdf"].includes(ext || "")) {
    return <FileText className="w-4 h-4 text-rose-600" />;
  }
  return <FileCheck className="w-4 h-4 text-[#547F24]" />;
}

export function OrderDocumentsSection({ orderId, initialDocuments, canManage }: Props) {
  const [documents, setDocuments] = useState<OrderDocumentItem[]>(initialDocuments);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    const toastId = toast.loading("Uploading document to Cloudflare R2...");

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", `orders/${orderId}`);

        // Upload to /api/upload (which streams directly to Cloudflare R2)
        const uploadRes = await fetch("/api/upload", {
          signal: AbortSignal.timeout(60000),
          headers: { "Idempotency-Key": crypto.randomUUID() },
          method: "POST",
          body: formData,
        });

        const uploadData = await uploadRes.json();
        if (!uploadRes.ok || !uploadData.r2Key) {
          throw new Error(uploadData.error || `Failed to upload ${file.name}`);
        }

        // Link document record to this order in database
        const linkRes = await uploadOrderDocument({
          orderId,
          fileName: file.name,
          r2Key: uploadData.r2Key,
        });

        if (linkRes.error || !linkRes.data) {
          throw new Error(linkRes.error || `Failed to save ${file.name}`);
        }

        setDocuments((prev) => [
          {
            id: linkRes.data!.id,
            fileName: linkRes.data!.fileName,
            r2Key: linkRes.data!.r2Key,
            uploadedAt: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      toast.success("Document(s) uploaded to Cloudflare R2 successfully!", { id: toastId });
    } catch (err) {
      console.error("Upload error:", err);
      toast.error((err instanceof Error && err.message) || "Failed to upload document", { id: toastId });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (docId: string, fileName: string) => {
    if (!await confirmAction(`Are you sure you want to delete "${fileName}"? This will also remove the file from Cloudflare R2.`, "Delete document", true)) {
      return;
    }

    setDeletingId(docId);
    try {
      const res = await deleteOrderDocument(docId);
      if (res.error) throw new Error(res.error);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      toast.success("Document deleted from R2");
    } catch (err) {
      toast.error((err instanceof Error && err.message) || "Failed to delete document");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Order Documents & Tech Packs
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold uppercase tracking-wider">
              ☁️ Cloudflare R2
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Share CADs, tech packs, measurement charts, lab dips, and shipping docs with your buyer.
          </p>
        </div>

        {canManage && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={handleFileUpload}
              className="hidden"
              id={`order-doc-upload-${orderId}`}
              disabled={isUploading}
            />
            <label
              htmlFor={`order-doc-upload-${orderId}`}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#8BC53D] hover:bg-[#7ab332] text-[#011207] shadow-xs cursor-pointer transition-all active:scale-95 ${
                isUploading ? "opacity-60 cursor-not-allowed pointer-events-none" : ""
              }`}
            >
              {isUploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UploadCloud className="w-3.5 h-3.5" />
              )}
              <span>{isUploading ? "Uploading to R2..." : "Upload Document"}</span>
            </label>
          </div>
        )}
      </div>

      {/* Document List */}
      {documents.length === 0 ? (
        <div className="py-8 px-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 flex flex-col items-center justify-center text-center space-y-2">
          <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <UploadCloud className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-slate-700">No documents uploaded yet</p>
          <p className="text-[11px] text-slate-400 max-w-sm">
            Upload spec sheets, cutting reports, or inspection certificates. Files are encrypted and stored in Cloudflare R2.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="group p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-[#8BC53D] hover:shadow-sm transition-all flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs">
                  {getFileIcon(doc.fileName)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate" title={doc.fileName}>
                    {doc.fileName}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    {new Date(doc.uploadedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <a
                  href={`/api/documents/${doc.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                  title="Download / View Document from R2"
                >
                  <Download className="w-4 h-4" />
                </a>

                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleDelete(doc.id, doc.fileName)}
                    disabled={deletingId === doc.id}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                    title="Delete Document"
                  >
                    {deletingId === doc.id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
