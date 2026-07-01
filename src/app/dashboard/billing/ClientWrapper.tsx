"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";

export function BillingClientWrapper() {
  const searchParams = useSearchParams();
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    if (searchParams.get("success") === "true") {
      setShowSuccess(true);
      // Optional: clean up URL after showing success
      window.history.replaceState({}, document.title, window.location.pathname);
      
      const timer = setTimeout(() => setShowSuccess(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  if (!showSuccess) return null;

  return (
    <div className="mb-6 rounded-xl bg-green-500/10 border border-green-500/20 p-4 flex items-center gap-3">
      <CheckCircle2 className="h-5 w-5 text-green-400" />
      <p className="text-sm font-medium text-green-400">
        Subscription updated successfully!
      </p>
    </div>
  );
}
