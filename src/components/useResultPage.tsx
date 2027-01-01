"use client";

import { useState } from "react";

export function useResultPage<T>(rows: T[], label: string, filterKey: string) {
  const [position, setPosition] = useState({ filterKey, page: 1 });
  // A new query must start at page one, including when clearing the query.
  if (position.filterKey !== filterKey) setPosition({filterKey, page:1});
  const pages = Math.max(1, Math.ceil(rows.length/10));
  const page = position.filterKey === filterKey ? Math.min(position.page,pages) : 1;
  const start = (page-1)*10;
  const controls = pages>1 && <nav aria-label={label+" pages"} className="my-3 flex flex-wrap items-center justify-end gap-3 text-xs font-semibold text-slate-700">
    <span className="mr-auto">{start+1}&ndash;{Math.min(start+10,rows.length)} of {rows.length} {label}</span>
    <button type="button" disabled={page===1} onClick={()=>setPosition({filterKey,page:page-1})}
      className="rounded-lg border bg-white px-3 py-2.5 enabled:hover:bg-emerald-50 disabled:opacity-40">Previous</button>
    <span role="status">Page {page} of {pages}</span>
    <button type="button" disabled={page===pages} onClick={()=>setPosition({filterKey,page:page+1})}
      className="rounded-lg border bg-white px-3 py-2.5 enabled:hover:bg-emerald-50 disabled:opacity-40">Next</button>
  </nav>;
  return { visible: rows.slice(start,start+10), controls };
}
