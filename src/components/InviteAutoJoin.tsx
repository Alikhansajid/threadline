"use client";

import { useEffect } from "react";
import { useOrganizationList } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * Silently activates a Clerk org session and redirects to /dashboard.
 * Used when the user already has a local OrgMembership but no active Clerk orgId in session.
 */
export function InviteAutoJoin({ clerkOrgId }: { clerkOrgId: string }) {
  const { setActive, isLoaded } = useOrganizationList();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded || !setActive) return;

    setActive({ organization: clerkOrgId })
      .then(() => {
        router.replace("/dashboard");
      })
      .catch(() => {
        // Fallback — push to dashboard even if setActive fails
        router.replace("/dashboard");
      });
  }, [isLoaded, setActive, clerkOrgId, router]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
        <p className="font-semibold text-slate-900">Taking you to your dashboard...</p>
        <p className="text-sm text-slate-500">Setting up your workspace session.</p>
      </div>
    </div>
  );
}
