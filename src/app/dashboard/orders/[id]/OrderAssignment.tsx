"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { assignOrder } from "@/app/actions/order";

type Props = {
  orderId: string;
  current: string | null;
  candidates: { id: string; label: string }[];
};

export default function OrderAssignment({ orderId, current, candidates }: Props) {
  const [selection, setSelection] = useState(current ?? "");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <form className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3"
      onSubmit={event => {
        event.preventDefault();
        startTransition(async () => {
          try {
            const result = await assignOrder(orderId, selection || null, current);
            setMessage(result.error ?? "Assignment saved.");
            router.refresh();
          } catch {
            setMessage("Unable to save. Refresh and try again.");
          }
        });
      }}>
      <label htmlFor="merchandiser" className="text-sm font-semibold">Responsible merchandiser</label>
      <select id="merchandiser" value={selection} disabled={pending}
        className="rounded-lg border border-slate-300 p-2 text-sm"
        onChange={event => { setSelection(event.target.value); setMessage(""); }}>
        <option value="">Unassigned</option>
        {current && !candidates.some(c => c.id === current) &&
          <option disabled value={current}>Previous assignee unavailable</option>}
        {candidates.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <button type="submit" disabled={pending || selection === (current ?? "")}
        className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-40">
        {pending ? "Saving..." : "Save assignment"}
      </button>
      <span role="status" className="text-sm text-slate-600">{message}</span>
    </form>
  );
}
