"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function InviteAcceptedPage() {
  const { isLoaded, userId, orgId } = useAuth();
  const router = useRouter();
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (!isLoaded) return;

    if (!userId) {
      router.push("/sign-in");
      return;
    }

    const checkAndRedirect = async () => {
      if (orgId) {
        // Sync/verify membership via server action or fallback check
        try {
          const res = await fetch("/api/auth/sync-membership", { method: "POST" });
          if (res.ok) {
            router.push("/dashboard");
            return;
          }
        } catch (e) {
          console.error("Sync Membership Error:", e);
        }
        router.push("/dashboard");
      } else {
        if (attempts >= 3) {
          router.push("/dashboard");
        } else {
          const timer = setTimeout(() => {
            setAttempts((prev) => prev + 1);
            router.refresh();
          }, 2000);
          return () => clearTimeout(timer);
        }
      }
    };

    checkAndRedirect();
  }, [isLoaded, userId, orgId, attempts, router]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 p-8 rounded-2xl max-w-md w-full text-center space-y-4 shadow-lg">
        <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Setting up your account...</h2>
        <p className="text-sm text-slate-500">
          Joining your team's workspace on Threadline. You will be redirected shortly.
        </p>
      </div>
    </div>
  );
}
