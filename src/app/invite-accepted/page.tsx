"use client";

import { useEffect, useState } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { updateUserName } from "@/app/actions/user";

export default function InviteAcceptedPage() {
  const { isLoaded, userId, orgId } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const [step, setStep] = useState<"SYNCING" | "ASK_NAME" | "DONE">("SYNCING");
  
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    if (!userId) {
      router.push("/sign-in");
      return;
    }

    const checkAndRedirect = async () => {
      try {
        await fetch("/api/auth/sync-membership", { method: "POST" });
        if (user && (!user.firstName || !user.lastName)) {
           setStep("ASK_NAME");
        } else {
           setStep("DONE");
           router.push("/dashboard");
        }
      } catch (e) {
        console.error("Sync Membership Error:", e);
        setStep("DONE");
        router.push("/dashboard");
      }
    };

    if (step === "SYNCING") {
      checkAndRedirect();
    }
  }, [isLoaded, userId, orgId, step, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    await updateUserName(firstName, lastName);
    setStep("DONE");
    router.push("/dashboard");
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 p-8 rounded-2xl max-w-md w-full shadow-lg">
        {step === "SYNCING" && (
          <div className="text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Setting up your account...</h2>
            <p className="text-sm text-slate-500">
              Joining your team's workspace on Threadline. You will be redirected shortly.
            </p>
          </div>
        )}

        {step === "ASK_NAME" && (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-bold text-slate-900">Welcome to the team!</h2>
              <p className="text-slate-500">Please provide your name so your team knows who you are in activity logs.</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">First / Department Name</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  placeholder="e.g., Ali or Production"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Last Name</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                  placeholder="e.g., Khan or Department"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-emerald-600 text-white font-bold py-3 rounded-xl hover:bg-emerald-700 transition-colors flex justify-center shadow-md"
            >
              {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : "Continue to Dashboard"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
