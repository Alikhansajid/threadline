"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export function InviteAutoJoin({ organizationId }: { organizationId?: string }) {
  const router = useRouter();

  useEffect(() => {
    router.replace("/dashboard");
  }, [organizationId, router]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
        </div>
        <p className="font-semibold text-slate-900">Taking you to your dashboard...</p>
        <p className="text-sm text-slate-500">Setting up your workspace session.</p>
      </div>
    </div>
  );
}
