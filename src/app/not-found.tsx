import Link from "next/link";
import { FileQuestion, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#081027] p-4 text-[#dbe1ff]">
      <div className="bg-[#171f36] border border-white/10 p-8 rounded-2xl max-w-md w-full text-center space-y-6 shadow-2xl">
        <div className="flex justify-center">
          <div className="p-3 bg-white/5 rounded-full text-[#7F89AC]">
            <FileQuestion className="h-10 w-10" />
          </div>
        </div>
        <div>
          <h2 className="text-2xl font-bold mb-2">Page Not Found</h2>
          <p className="text-[#7F89AC] text-sm">
            We couldn't find the page you were looking for. It might have been moved or doesn't exist.
          </p>
        </div>
        <div className="pt-4 border-t border-white/5">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 w-full px-6 py-2.5 bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] text-white rounded-lg text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            <Home className="h-4 w-4" />
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
