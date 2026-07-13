"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createOrganizationAction, getExistingOrganization } from "./actions";
import { useOrganizationList } from "@clerk/nextjs";

import { SignOutButton } from "@clerk/nextjs";
import { LogOut, Loader2 } from "lucide-react";

export default function OnboardingPage() {
  const router = useRouter();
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
      // First check if Clerk knows they are in an org (e.g., invited users)
      if (isLoaded && userMemberships.data && userMemberships.data.length > 0) {
        try {
          if (setActive) {
            await setActive({ organization: userMemberships.data[0].organization.id });
          }
        } catch (e) {
          console.error("Failed to set active organization:", e);
        }
        router.replace("/dashboard");
        return;
      }

      // If Clerk doesn't have it, fallback to checking our DB
      if (isLoaded) {
        try {
          const result = await getExistingOrganization();
          if (result?.orgId) {
            try {
              if (setActive) {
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
      <div className="flex min-h-screen items-center justify-center bg-[#081027]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#CC3CFE] border-t-transparent" />
          <p className="text-sm text-[#7F89AC]">Checking your account...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#081027] px-4 py-12 sm:px-6 lg:px-8 relative">
      <div className="absolute top-4 right-4">
        <SignOutButton redirectUrl="/sign-in">
          <button className="text-sm text-[#7F89AC] hover:text-[#dbe1ff] flex items-center gap-2 transition-colors">
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </SignOutButton>
      </div>
      <div className="w-full max-w-md space-y-8 bg-[#0A1739] p-8 rounded-2xl border border-[#0A1330] shadow-2xl">
        <div className="text-center">
          <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] bg-clip-text text-transparent">
            Welcome to Threadline
          </h2>
          <p className="mt-2 text-sm text-[#7F89AC]">
            Let's set up your factory profile to get started.
          </p>
        </div>

        {error && (
          <div className="rounded-md bg-rose-500/10 border border-rose-500/30 p-4">
            <p className="text-sm font-medium text-[#F43F5E]">{error}</p>
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-[#D9E0FA]"
              >
                Factory / Organization Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                placeholder="e.g., SMK Sons Fabrics"
                className="mt-1 block w-full px-3 py-2 bg-[#081027] border border-[#0A1330] rounded-md text-[#D9E0FA] placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE] focus:border-[#CC3CFE] sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="location"
                className="block text-sm font-medium text-[#D9E0FA]"
              >
                Location
              </label>
              <input
                id="location"
                name="location"
                type="text"
                required
                placeholder="e.g., Sialkot, Pakistan"
                className="mt-1 block w-full px-3 py-2 bg-[#081027] border border-[#0A1330] rounded-md text-[#D9E0FA] placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE] focus:border-[#CC3CFE] sm:text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="productType"
                className="block text-sm font-medium text-[#D9E0FA]"
              >
                Primary Product Type
              </label>
              <input
                id="productType"
                name="productType"
                type="text"
                required
                placeholder="e.g., Knitwear & Apparel"
                className="mt-1 block w-full px-3 py-2 bg-[#081027] border border-[#0A1330] rounded-md text-[#D9E0FA] placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-[#CC3CFE] focus:border-[#CC3CFE] sm:text-sm"
              />
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="group relative w-full flex justify-center items-center gap-2 py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-gradient-to-r from-[#CC3CFE] to-[#7133D4] hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#CC3CFE] disabled:opacity-50 transition-opacity"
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
