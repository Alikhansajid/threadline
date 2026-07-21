"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createOrganizationAction, getExistingOrganization } from "./actions";
import { useOrganizationList, useAuth } from "@clerk/nextjs";

import { SignOutButton } from "@clerk/nextjs";
import { LogOut, Loader2 } from "lucide-react";

export default function OnboardingPage() {
  const router = useRouter();
  const { orgId: currentOrgId } = useAuth();
  const { setActive, userMemberships, isLoaded } = useOrganizationList({
    userMemberships: {
      infinite: true,
    },
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  // On mount, check if user already has a factory → redirect to dashboard
  useEffect(() => {
    async function checkExisting() {
      if (!isLoaded) return;

      try {
        // Always check our DB first. If they have a Clerk org but no DB record (desync),
        // they must stay on this page to create a new one.
        const result = await getExistingOrganization();
        if (result?.orgId) {
          try {
            if (setActive && result.orgId !== currentOrgId) {
              await setActive({ organization: result.orgId });
            }
          } catch (e) {
            console.error("Failed to set active organization from DB:", e);
          }
          router.replace("/dashboard");
          return;
        }
      } catch (err) {
        console.error("Failed to check existing org:", err);
      }
      setChecking(false);
    }
    checkExisting();
  }, [setActive, router, isLoaded, userMemberships.data]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const result = await createOrganizationAction(formData);

    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (result?.success) {
      if (setActive && result.orgId) {
        await setActive({ organization: result.orgId });
      }
      router.push("/dashboard");
    }
  };

  // Show a loading state while checking for existing org
  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-sm text-slate-500">Checking your account...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8 relative">
      <div className="absolute top-4 right-4">
        <SignOutButton redirectUrl="/sign-in">
          <button className="text-sm text-slate-500 hover:text-slate-900 flex items-center gap-2 transition-colors">
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </SignOutButton>
      </div>
      <div className="w-full max-w-md space-y-8 bg-white p-8 rounded-2xl border border-slate-200 shadow-xl">
        <div className="text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Welcome to Threadline
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Let's set up your factory profile to get started.
          </p>
        </div>

        {error && (
          <div className="rounded-md bg-red-50 border border-red-200 p-4">
            <p className="text-sm font-medium text-red-600">{error}</p>
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-slate-700"
              >
                Factory / Organization Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                placeholder="e.g., SMK Sons Fabrics"
                className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 sm:text-sm shadow-sm"
              />
            </div>

            <div>
              <label
                htmlFor="location"
                className="block text-sm font-medium text-slate-700"
              >
                Location
              </label>
              <input
                id="location"
                name="location"
                type="text"
                required
                placeholder="e.g., Sialkot, Pakistan"
                className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 sm:text-sm shadow-sm"
              />
            </div>

            <div>
              <label
                htmlFor="productType"
                className="block text-sm font-medium text-slate-700"
              >
                Primary Product Type
              </label>
              <input
                id="productType"
                name="productType"
                type="text"
                required
                placeholder="e.g., Knitwear & Apparel"
                className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 sm:text-sm shadow-sm"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center items-center gap-2 py-2.5 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 transition-colors shadow-sm"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {loading ? "Creating workspace..." : "Complete Setup"}
            </button>
          </div>


        </form>
      </div>
    </div>
  );
}
