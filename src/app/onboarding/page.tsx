"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createOrganizationAction, createBuyerProfileAction, getExistingOrganization } from "./actions";
import { useOrganizationList, useAuth, useSession, SignOutButton } from "@clerk/nextjs";
import { Building2, ShoppingBag, LogOut, Loader2, CheckCircle2, ArrowRight } from "lucide-react";

export default function OnboardingPage() {
  const router = useRouter();
  const { orgId: currentOrgId } = useAuth();
  const { session } = useSession();
  const { setActive, isLoaded, userMemberships } = useOrganizationList({
    userMemberships: { infinite: true },
  });

  const [checking, setChecking] = useState(true);
  const [selectedRole, setSelectedRole] = useState<"OWNER" | "BUYER" | null>(null);
  const [step, setStep] = useState<"ROLE_SELECT" | "FORM">("ROLE_SELECT");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Buyer Form State
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [country, setCountry] = useState("USA");

  useEffect(() => {
    async function checkExisting() {
      if (!isLoaded) return;

      try {
        const result = await getExistingOrganization();
        if (result?.isBuyer) {
          router.replace("/buyer-portal");
          return;
        }
        if (result?.orgId) {
          // Only call setActive if we have a valid session and the org differs
          if (setActive && session && result.orgId !== currentOrgId) {
            try {
              await setActive({ organization: result.orgId, session: session.id });
            } catch (e) {
              console.error("Failed to set active organization:", e);
              // Fallback: redirect anyway — layout will handle org sync
            }
          }
          router.replace("/dashboard");
          return;
        }
        if (result?.hasPendingInvite) {
          router.replace("/invite-check");
          return;
        }
      } catch (err) {
        console.error("Failed to check existing account state:", err);
      }
      setChecking(false);
    }
    checkExisting();
  }, [setActive, router, isLoaded, currentOrgId, session]);

  const handleOwnerSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const result = await createOrganizationAction(formData);

    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (result?.success) {
      if (setActive && result.orgId && session) {
        try {
          await setActive({ organization: result.orgId, session: session.id });
        } catch (e) {
          console.error("Failed to set active organization:", e);
        }
      }
      router.push("/dashboard");
    }
  };

  const handleBuyerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = await createBuyerProfileAction({
      firstName,
      lastName,
      companyName,
      country,
    });

    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (result?.success) {
      router.push("/buyer-portal");
    }
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          <p className="text-sm text-slate-500 font-medium">Checking your account...</p>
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

      <div className="w-full max-w-xl space-y-8 bg-white p-8 rounded-2xl border border-slate-200 shadow-xl">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Welcome to Threadline
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {step === "ROLE_SELECT"
              ? "How will you use Threadline?"
              : selectedRole === "OWNER"
              ? "Let's set up your factory profile to get started."
              : "Complete your buyer profile to view shared orders."}
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4">
            <p className="text-sm font-medium text-red-600">{error}</p>
          </div>
        )}

        {step === "ROLE_SELECT" ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4">
              {/* Card 1: Factory Owner */}
              <div
                onClick={() => setSelectedRole("OWNER")}
                className={`cursor-pointer rounded-2xl p-6 transition-all border ${
                  selectedRole === "OWNER"
                    ? "border-2 border-blue-600 bg-blue-50/50 shadow-sm"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-blue-100 text-blue-600">
                    <Building2 className="h-6 w-6" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900 text-lg">
                        I manage a factory or buying house
                      </h3>
                      {selectedRole === "OWNER" && (
                        <CheckCircle2 className="h-5 w-5 text-blue-600" />
                      )}
                    </div>
                    <p className="text-sm text-slate-500 mt-1">
                      Set up your workspace, manage export orders, and share progress with buyers.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 2: Buyer / Brand */}
              <div
                onClick={() => setSelectedRole("BUYER")}
                className={`cursor-pointer rounded-2xl p-6 transition-all border ${
                  selectedRole === "BUYER"
                    ? "border-2 border-blue-600 bg-blue-50/50 shadow-sm"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-xl bg-emerald-100 text-emerald-600">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900 text-lg">
                        I source from export factories
                      </h3>
                      {selectedRole === "BUYER" && (
                        <CheckCircle2 className="h-5 w-5 text-blue-600" />
                      )}
                    </div>
                    <p className="text-sm text-slate-500 mt-1">
                      Track your orders across multiple suppliers in one place — no links to manage.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                if (selectedRole) setStep("FORM");
              }}
              disabled={!selectedRole}
              className="w-full py-3 px-6 rounded-xl bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 transition-all shadow-md flex items-center justify-center gap-2"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : selectedRole === "OWNER" ? (
          /* STEP 2A: Factory Owner Form */
          <form className="space-y-6" onSubmit={handleOwnerSubmit}>
            <div className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-slate-700">
                  Factory / Organization Name *
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  placeholder="e.g., SMK Sons Fabrics"
                  className="mt-1 block w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                />
              </div>

              <div>
                <label htmlFor="location" className="block text-sm font-medium text-slate-700">
                  Location *
                </label>
                <input
                  id="location"
                  name="location"
                  type="text"
                  required
                  placeholder="e.g., Sialkot, Pakistan"
                  className="mt-1 block w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                />
              </div>

              <div>
                <label htmlFor="productType" className="block text-sm font-medium text-slate-700">
                  Primary Product Type *
                </label>
                <input
                  id="productType"
                  name="productType"
                  type="text"
                  required
                  placeholder="e.g., Knitwear & Apparel"
                  className="mt-1 block w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep("ROLE_SELECT")}
                className="py-2.5 px-4 border border-slate-300 rounded-xl text-slate-600 font-semibold text-sm hover:bg-slate-50 transition-colors"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 px-4 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-md flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? "Creating workspace..." : "Complete Setup"}
              </button>
            </div>
          </form>
        ) : (
          /* STEP 2B: Buyer Profile Form */
          <form className="space-y-6" onSubmit={handleBuyerSubmit}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">First Name *</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Jane"
                  className="mt-1 block w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">Last Name *</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Doe"
                  className="mt-1 block w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Company / Brand Name *
              </label>
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. ECOSTITCH LTD"
                className="mt-1 block w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Country *</label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="mt-1 block w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-sm shadow-sm"
              >
                <option value="USA">United States</option>
                <option value="UK">United Kingdom</option>
                <option value="Germany">Germany</option>
                <option value="France">France</option>
                <option value="Canada">Canada</option>
                <option value="Australia">Australia</option>
                <option value="Spain">Spain</option>
                <option value="Italy">Italy</option>
                <option value="Netherlands">Netherlands</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep("ROLE_SELECT")}
                className="py-2.5 px-4 border border-slate-300 rounded-xl text-slate-600 font-semibold text-sm hover:bg-slate-50 transition-colors"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2.5 px-4 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-md flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {loading ? "Saving Profile..." : "Access Buyer Portal"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
