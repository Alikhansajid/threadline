import Link from "next/link";
import { FileQuestion, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 text-slate-900">
      <div className="bg-white border border-slate-200 p-8 rounded-2xl max-w-md w-full text-center space-y-6 shadow-lg">
        <div className="flex justify-center">
          <div className="p-3 bg-slate-100 rounded-full text-slate-400">
            <FileQuestion className="h-10 w-10" />
          </div>
        </div>
        <div>
          <h2 className="text-2xl font-bold mb-2">Page Not Found</h2>
          <p className="text-slate-500 text-sm">
            We couldn&apos;t find the page you were looking for. It might have been moved or doesn&apos;t exist.
          </p>
        </div>
        <div className="pt-4 border-t border-slate-100">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 w-full px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-bold hover:bg-emerald-700 transition-colors"
          >
            <Home className="h-4 w-4" />
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
