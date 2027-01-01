"use client";

import { useActionState, type ReactNode } from "react";
import { operate, recordOutput } from "@/app/actions/operations";

export default function OperationForm({ office, op, label, children, action }: {
  office: string; op: string; label: string; children: ReactNode; action?: typeof operate;
}) {
  const [state, submit, pending] = useActionState(action ?? (op === "output" ? recordOutput : operate), {});
  return <form action={submit} className="flex flex-wrap items-end gap-3 text-sm [&_input]:rounded-lg [&_input]:border [&_input]:border-slate-300 [&_input]:p-2 [&_select]:max-w-full [&_select]:rounded-lg [&_select]:border [&_select]:border-slate-300 [&_select]:bg-white [&_select]:p-2">
    <input type="hidden" name="office" value={office} />
    <input type="hidden" name="op" value={op} />
    {children}
    <button disabled={pending} className="rounded-lg bg-emerald-800 px-4 py-2.5 font-semibold text-white disabled:opacity-50">
      {pending ? "Saving..." : label}
    </button>
    <span role="status" className={state.error ? "text-red-700" : "text-emerald-800"}>{state.error || state.success}</span>
  </form>;
}
