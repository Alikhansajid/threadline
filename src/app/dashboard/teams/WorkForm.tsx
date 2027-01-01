"use client";

import { useActionState, type ReactNode } from "react";
import { changeWork } from "@/app/actions/teams";

export default function WorkForm({ office, op, label, children, danger = false }: {
  office: string; op: string; label: string; children: ReactNode; danger?: boolean;
}) {
  const [state, action, pending] = useActionState(changeWork, { success: "" });
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 text-sm">
      <input type="hidden" name="office" value={office} />
      <input type="hidden" name="op" value={op} />
      {children}
      <button disabled={pending} className={`rounded-lg px-4 py-2.5 font-semibold text-white disabled:opacity-50 ${danger ? "bg-red-700 hover:bg-red-800" : "bg-emerald-800 hover:bg-emerald-900"}`}>
        {pending ? "Saving..." : label}
      </button>
      <span role="status" className={state.error ? "text-red-700" : "text-emerald-800"}>
        {state.error || state.success}
      </span>
    </form>
  );
}
