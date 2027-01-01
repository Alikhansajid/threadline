"use client";

import ThreadlineImage from "next/image";
import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { Building2, Check, ChevronDown, Loader2, Sparkles } from "lucide-react";
import useSWRInfinite from "swr/infinite";
import { fetcher } from "@/lib/fetcher";

interface UserOrg {
  organizationId: string;
  name: string;
  location?: string;
  role: string;
}

interface WorkspacesResponse {
  workspaces: UserOrg[];
  next: string | null;
}

export function WorkspaceSwitcher({currentName}:{currentName?:string}) {
  const { data: session, update } = useSession();

  const [isOpen, setIsOpen] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch joined organizations via SWR (auto-caching + revalidation)
  const userId = session?.user?.id;
  const { data, size, setSize, error, mutate } = useSWRInfinite<WorkspacesResponse>(
    (index, prev: WorkspacesResponse | null) => {
      if (!userId || !isOpen || (index && !prev?.next)) return null;
      return ["/api/user/workspaces?limit=20" + (prev?.next ? "&after=" + encodeURIComponent(prev.next) : ""), userId];
    },
    ([url]: [string,string]) => fetcher<WorkspacesResponse>(url)
  );
  const organizations = data?.flatMap(page => page.workspaces) ?? [];
  const more = data?.at(-1)?.next;

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const activeOrgId = session?.user?.organizationId;
  const activeOrgName = currentName || session?.user?.orgName || "Select Workspace";

  const handleSwitch = async (targetOrgId: string) => {
    if (targetOrgId === activeOrgId) {
      setIsOpen(false);
      return;
    }

    try {
      setSwitchingId(targetOrgId);
      // Trigger NextAuth JWT callback update
      await update({
        user: {
          organizationId: targetOrgId,
        },
      });

      setIsOpen(false);
      window.location.assign("/dashboard");
    } catch (err) {
      console.error("Workspace switch failed:", err);
      setSwitchingId(null);
    }
  };

  const targetOrg = organizations.find((o) => o.organizationId === switchingId);

  return (
    <div className="relative font-sans" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 shadow-2xs hover:border-emerald-300 transition-all cursor-pointer"
      >
        <div className="p-1 rounded-md bg-emerald-50 text-emerald-600 border border-emerald-200 shrink-0">
          <Building2 className="w-3.5 h-3.5" />
        </div>
        <div className="text-left min-w-0">
          <p className="text-xs font-extrabold text-zinc-950 truncate max-w-[68px] sm:max-w-[150px]">
            {activeOrgName}
          </p>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-64 bg-white border border-zinc-200/90 rounded-2xl shadow-xl z-50 p-2 space-y-1 overflow-hidden">
          <div className="px-3 py-1.5 flex items-center justify-between border-b border-zinc-100">
            <span className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-wider">
              Your Workspaces
            </span>
            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">
              {organizations.length}{more ? "+" : ""} Joined
            </span>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-1 pt-1">
            {error ? <button onClick={()=>void mutate()} className="p-3 text-sm">Could not load offices. Retry</button> : !data ? <p role="status" className="p-3 text-sm">Loading offices...</p> : organizations.length === 0 ? (
              <p className="text-xs text-zinc-400 p-3 text-center font-mono">No workspaces found</p>
            ) : (
              organizations.map((org) => {
                const isActive = org.organizationId === activeOrgId;
                const isSwitching = switchingId === org.organizationId;

                return (
                  <button
                    key={org.organizationId}
                    onClick={() => handleSwitch(org.organizationId)}
                    disabled={!!switchingId}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all cursor-pointer ${
                      isActive
                        ? "bg-emerald-50/80 text-emerald-950 font-bold border border-emerald-200/80"
                        : "hover:bg-zinc-50 text-zinc-700 hover:text-zinc-950"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Building2 className={`w-4 h-4 shrink-0 ${isActive ? "text-emerald-600" : "text-zinc-400"}`} />
                      <div className="text-left truncate">
                        <p className="truncate font-bold text-zinc-950">{org.name}</p>
                        <p className="text-[10px] text-zinc-500 font-mono">
                          {org.role ? org.role.replace("_", " ") : "Member"}
                        </p>
                      </div>
                    </div>

                    {isSwitching ? (
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-600 shrink-0" />
                    ) : isActive ? (
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : null}
                  </button>
                );
              })
            )}
            {more && !error && <button className="w-full p-2 text-sm font-bold text-emerald-800" disabled={size > (data?.length ?? 0)} onClick={()=>void setSize(size+1)}>Load more offices</button>}
          </div>
        </div>
      )}

      {/* Full-Screen Workspace Switching Loader Modal */}
      {switchingId && (
        <div className="fixed inset-0 bg-zinc-950/60 backdrop-blur-md z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-zinc-200/90 p-8 max-w-sm w-full shadow-2xl text-center space-y-5 relative overflow-hidden">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />

            <div className="relative mx-auto w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 p-[1.5px] shadow-lg shadow-emerald-500/20">
              <div className="w-full h-full bg-white rounded-[14px] flex items-center justify-center">
                <ThreadlineImage unoptimized width={96} height={96} src="/threadline.webp" alt="Threadline" className="w-8 h-8 rounded-md object-contain animate-pulse" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-extrabold text-zinc-950 tracking-tight flex items-center justify-center gap-2">
                <span>Switching Workspace</span>
                <Sparkles className="h-4 w-4 text-emerald-500 animate-spin" />
              </h3>
              <p className="text-xs text-zinc-600 font-medium">
                Loading <span className="font-bold text-emerald-700">{targetOrg?.name || "new workspace"}</span>
              </p>
              <p className="text-[11px] text-zinc-400 font-mono">Updating telemetry context &amp; permissions...</p>
            </div>

            <div className="w-full bg-zinc-100 rounded-full h-2 overflow-hidden border border-zinc-200/80 p-0.5">
              <div className="bg-gradient-to-r from-emerald-600 to-teal-500 h-full rounded-full animate-pulse w-full" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
