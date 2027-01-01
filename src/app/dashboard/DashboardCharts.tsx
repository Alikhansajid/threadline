"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, CalendarDays, Layers3, Truck } from "lucide-react";
import type { dispatchWeeks, deadlineWeeks } from "@/lib/dashboard-metrics";

type Props = {
  upcoming: ReturnType<typeof deadlineWeeks>;
  weeks: ReturnType<typeof dispatchWeeks>;
  shipping: boolean;
  active: number;
  completed: number;
  onTime: string;
  stages: { name: string; count: number }[];
  units: number;
  excluded: number;
  deadlines: { id: string; reference: string; buyer: string; days: number; remaining: number; date: string }[];
};

const format = (n:number) => n.toLocaleString("en-US");
const filters = ["All", "Overdue", "Next 7 days", "Later"];
const colors = ["#e26949","#ecad36","#008a6b"];
const panel = "min-w-0 rounded-2xl border border-[#dbe5db] bg-white p-5 sm:p-6 shadow-xs";
const bucket = (days:number) => days < 0 ? 1 : days < 7 ? 2 : 3;

export default function DashboardCharts({ weeks: past, upcoming, shipping, deadlines, active, completed, onTime, stages, units, excluded }:Props) {
  const [future,setFuture] = useState(!shipping || !past.some(w=>w.shipments));
  const weeks = future ? upcoming.map(w=>({ ...w, count:w.orders })) : past.map(w=>({ ...w, count:w.shipments }));
  const [metric,setMetric] = useState<"pieces"|"count">("pieces");
  const [week,setWeek] = useState<number|null>(null);
  const [filter,setFilter] = useState(0);
  const [expanded,setExpanded] = useState(false);
  const unit = metric === "pieces" ? "pieces" : future ? "orders" : "shipments";
  const available = future || shipping;
  const total = weeks.reduce((sum,w)=>sum+w[metric],0);
  const max = Math.max(1,...weeks.map(w=>w[metric]));
  const selected = week === null ? null : weeks[week];
  const counts = filters.map((_,i)=>i ? deadlines.filter(d=>bucket(d.days)===i).length : deadlines.length);
  const queue = filter ? deadlines.filter(d=>bucket(d.days)===filter) : deadlines;
  const metrics = [
    ["Open orders", format(active)], ["Overdue", format(counts[1])],
    ["Due in 7 days",format(counts[2])], ["Fully dispatched",format(completed)], ["On time",onTime],
  ];
  const bars = stages.filter(s=>s.count>0);
  return <div className="space-y-5 text-[#132e29] tabular-nums">
    <dl className="grid grid-cols-2 gap-y-3 rounded-2xl border border-[#dbe5db] bg-white py-5 sm:grid-cols-5">
      {metrics.map(([label,value],i)=><div key={label} className="px-5 max-sm:last:col-span-2 max-sm:last:flex max-sm:last:items-center max-sm:last:justify-between max-sm:last:border-t max-sm:last:border-slate-100 max-sm:last:pt-2 sm:border-l sm:border-zinc-100 sm:first:border-0">
        <dt className="text-xs font-medium text-slate-600">{label}</dt>
        <dd className={`mt-1 text-2xl sm:text-3xl font-semibold tracking-tight ${i===1 && counts[1] ? "text-[#be472b]" : i===4 ? "text-emerald-700" : ""}`}>{value}</dd>
      </div>)}
    </dl>

    <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
      <section className="min-w-0 rounded-2xl bg-[#112720] p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-semibold"><Truck size={19} className="text-[#c3ec91]"/>{future ? "Upcoming deadlines" : "Weekly dispatches"}</h2>
          <div role="group" aria-label="Chart measure" className="flex rounded-lg bg-black/20 p-1 text-xs font-semibold">
            {(["pieces","count"] as const).map(key=><button key={key} type="button" aria-pressed={metric===key}
              className={"rounded-md px-3 py-1.5 capitalize "+(metric===key?"bg-white text-emerald-950":"text-emerald-50")}
              onClick={()=>setMetric(key)}>{key==="pieces" ? "Pieces" : future ? "Orders" : "Shipments"}</button>)}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-baseline gap-x-2" aria-live="polite">
          <strong className="text-4xl font-semibold tracking-tight">{available ? format(selected?.[metric] ?? total) : "—"}</strong>
          <span className="text-sm text-emerald-100">{unit} · {selected ? selected.label+" – "+selected.end : future ? "Next 8 weeks" : "Last 8 weeks"}</span>
          {selected && <button type="button" className="ml-auto text-xs underline" onClick={()=>setWeek(null)}>Reset</button>}
        </div>
        {available && total>0 ? <div className="relative mt-6 grid h-48 grid-rows-1 grid-cols-8 gap-1 sm:gap-3">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between">
            {[0,1,2,3,4].map(i=><div key={i} className="border-t border-dashed border-white/15"/>)}
          </div>
          {weeks.map((w,i)=><button type="button" key={w.label} aria-pressed={week===i}
            aria-label={w.label+" to "+w.end+", "+format(w[metric])+" "+unit}
            onClick={()=>setWeek(week===i ? null : i)}
            className="group relative flex min-h-0 min-w-0 flex-col items-center justify-end rounded-md hover:bg-white/5 focus-visible:outline-white">
            <div className="flex min-h-0 h-full w-full items-end justify-center pt-6">
              <div style={{height:100*w[metric]/max+"%"}}
                className={`motion-safe:transition-[height] motion-safe:duration-400 relative w-3/4 max-w-14 rounded-t-md ${week===i || (week===null && i===7) ? "bg-[#c1fa68]" : "bg-[#58bd9c] group-hover:bg-[#a1e7c3]"}`}>
                <span className="absolute bottom-full left-1/2 -translate-x-1/2 pb-1 text-[9px] font-medium sm:text-xs">
                  {w[metric]>=1000 ? Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:1}).format(w[metric]) : format(w[metric])}
                </span>
              </div>
            </div>
            <span className="mt-2 h-5 shrink-0 text-[10px] text-emerald-50 sm:text-xs">{w.label}</span>
          </button>)}
        </div> : <p className="mt-6 grid h-48 place-items-center rounded-xl border border-dashed border-white/25 p-5 text-center text-sm text-emerald-100">
          {future ? "No "+unit+" due in the next eight weeks." : shipping ? "No dispatches recorded in the last eight weeks." : "Dispatch history is unavailable."}</p>}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100">
          <span>Week starting (UTC)</span>
          {shipping && <button type="button" className="font-semibold text-[#c1fa68] underline underline-offset-4"
            onClick={()=>{ setFuture(!future); setWeek(null); }}>
            {future ? "View dispatch history" : "View upcoming deadlines"}
          </button>}
        </div>
      </section>
      <section className={panel}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold"><Layers3 size={18}/>Production stages</h2>
          <Link href="/dashboard/progress" className="flex items-center gap-1 text-xs font-semibold text-emerald-800">Progress <ArrowUpRight size={15}/></Link>
        </div>
        <p className="mt-5 text-sm text-slate-500"><strong className="mr-1 text-3xl font-semibold tracking-tight text-emerald-950">{format(units)}</strong> pieces on open orders</p>
        <div className="mt-5 max-h-80 space-y-3 overflow-y-auto pr-1">
          {bars.map(s=><div key={s.name}>
            <div className="mb-1.5 flex justify-between gap-4 text-sm">
              <span className="truncate" title={s.name}>{s.name}</span>
              <span className="whitespace-nowrap font-semibold">{format(s.count)} <span className="ml-1 text-xs font-normal text-slate-500">{Math.round(100*s.count/Math.max(1,units))}%</span></span>
            </div>
            <div className="h-2 rounded-full bg-[#eef2ec]">
              <div style={{width:Math.min(100,100*s.count/Math.max(1,units))+"%"}}
                className={"motion-safe:transition-[width] motion-safe:duration-300 h-full rounded-full "+(s.name==="Not started"?"bg-[#e4a238]":"bg-emerald-600")}/>
            </div>
          </div>)}
          {!bars.length && <p className="py-8 text-sm text-slate-500">No visible production quantities yet.</p>}
        </div>
        {excluded>0 && <p className="mt-3 text-xs text-slate-500">{excluded} open {excluded===1?"order":"orders"} excluded because some stages are unavailable.</p>}
      </section>
    </div>

    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold"><CalendarDays size={18}/>Order deadlines</h2>
        <div role="group" aria-label="Filter deadlines" className="flex flex-wrap gap-1">
          {filters.map((f,i)=><button type="button" key={f} aria-pressed={filter===i}
            className={"rounded-lg px-3 py-2 text-xs font-semibold "+(filter===i ? "bg-emerald-950 text-white":"bg-slate-50 text-slate-700 hover:bg-emerald-50")}
            onClick={()=>{setFilter(i);setExpanded(false)}}>{f} · {counts[i]}</button>)}
        </div>
      </div>
      <div className="my-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        {colors.map((color,i)=>counts[i+1]>0 && <div key={color} className="motion-safe:transition-opacity motion-safe:duration-200"
          style={{opacity:filter===0||filter===i+1?1:0.2,backgroundColor:color,flex:counts[i+1]}}/>)}
      </div>
      <div className="divide-y divide-slate-100" aria-live="polite">
        {(expanded ? queue : queue.slice(0,5)).map(d=><Link key={d.id} href={"/dashboard/orders/"+d.id}
          className="flex items-center gap-3 rounded-md py-3 text-sm hover:bg-emerald-50">
          <span className="size-2 shrink-0 rounded-full" style={{backgroundColor:colors[bucket(d.days)-1]}}/>
          <span className="min-w-0 flex-1"><strong className="block truncate">{d.reference}</strong><span className="block truncate text-xs text-slate-500">{d.buyer}</span></span>
          <span className="hidden text-xs text-slate-600 sm:block">{format(d.remaining)} pcs left</span>
          <span className="w-28 text-right text-xs"><span className={"block font-semibold "+(d.days<0?"text-red-700":"text-slate-800")}>
            {d.days<0 ? -d.days+"d late" : d.days===0 ? "Due today" : "Due in "+d.days+"d"}
          </span>{d.date}</span>
          <ArrowUpRight size={16}/>
        </Link>)}
        {!queue.length && <p className="py-4 text-sm text-slate-500">No deadlines in this group.</p>}
      </div>
      {queue.length>5 && <button type="button" className="mt-3 text-sm font-semibold text-emerald-800" onClick={()=>setExpanded(!expanded)}>
        {expanded?"Show fewer":"Show all "+queue.length+" orders"}
      </button>}
    </section>
  </div>;
}
