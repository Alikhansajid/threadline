"use client";

import { useSearch } from "@/components/useSearch";
import Link from "next/link";
import {findDashboardOrders} from "@/app/actions/suite-options";
import { useState,useEffect } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";

type Lookup = {id:string; po:string; buyer:string; styles:string};
export function FindOrder() {
  const [text, setText, textInput] = useSearch();
  const query=text.trim().toLowerCase();
  const [result,setResult]=useState<{query:string;rows:Lookup[];failed?:boolean}>();
  useEffect(()=>{
    if(!query)return;
    let live=true;
    findDashboardOrders(query).then(rows=>{if(live)setResult({query,rows})})
      .catch(()=>{if(live)setResult({query,rows:[],failed:true})});
    return ()=>{live=false;};
  },[query]);
  const hits=result?.query===query?result.rows:[];
  return <div className="relative w-full sm:max-w-sm" onKeyDown={e=>{if(e.key==="Escape")setText("")}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setText("");}}>
    <Search size={17} className="absolute left-3 top-3 text-emerald-800" />
    <input type="search" aria-label="Find an order" autoComplete="off" value={textInput}
      onChange={e=>setText(e.target.value)} placeholder="Find a PO, buyer or style"
      className="h-11 w-full rounded-xl border border-[#cadbc6] bg-white pl-10 pr-3 text-sm shadow-xs"/>
    {query && text === textInput && <div className="absolute inset-x-0 top-full z-30 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
      <p role="status" className="p-2 text-xs text-slate-600">{result?.query!==query?"Searching...":result.failed?"Search unavailable":hits.length>6?"Showing the first 6 matches":hits.length ? hits.length+" matches" : "No orders found"}</p>
      {hits.slice(0,6).map(o=><Link key={o.id} href={"/dashboard/orders/"+o.id} className="block rounded-lg p-2 text-sm hover:bg-emerald-50">
        <strong>{o.po}</strong> / {o.buyer}<span className="block break-words text-xs text-slate-600">{o.styles}</span>
      </Link>)}
    </div>}
  </div>;
}

export type Task = {sample?:boolean; label:string; detail:string; href:string; days?:number; date?:string; review?:boolean; blocked:boolean};
export function DailyQueue({tasks,scope,focus}:{tasks:Task[];scope:string;focus:string}) {
  const [filter,setFilter]=useState(focus);
  const [expanded,setExpanded]=useState(false);
  const [text, setText, textInput] = useSearch();
  const buckets:Record<string,Task[]> = {
    All:tasks, Today:tasks.filter(t=>t.days===0), Late:tasks.filter(t=>(t.days??0)<0),
    Samples:tasks.filter(t=>t.sample), Blocked:tasks.filter(t=>t.blocked), Approvals:tasks.filter(t=>t.review),
  };
  const results=buckets[filter].filter(t=>(t.label+" "+t.detail).toLowerCase().includes(text.trim().toLowerCase()));
  return <section className="min-w-0 rounded-2xl border border-[#d4e4c1] bg-white lg:col-span-3">
    <header className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
      <div><h2 className="text-lg font-bold tracking-tight">{scope}</h2></div>
      <div className="relative min-w-0 w-full sm:w-auto">
        <input aria-label="Search tasks" placeholder="Search tasks" type="text" value={textInput} onChange={e=>setText(e.target.value)}
          className="w-full sm:w-44 rounded-lg border border-slate-200 py-2 pr-8 pl-3 text-xs"/>
        {textInput && <button aria-label="Clear tasks search" onClick={()=>setText("")} className="absolute right-1 top-1 p-1"><X size={16}/></button>}
      </div>
    </header>
    <div role="group" aria-label="Task filters" className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1 border-b border-slate-100 p-3">
      {Object.entries(buckets).map(([key,list])=><button key={key} aria-pressed={key===filter} onClick={()=>{setFilter(key);setExpanded(false)}}
        className="rounded-lg px-1 sm:px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 aria-pressed:bg-emerald-900 aria-pressed:text-white">
        {key} <span className="ml-1 tabular-nums">{list.length}</span></button>)}
    </div>
    <div className="sr-only" role="status">{results.length} matching tasks</div>
    <div key={filter+text} aria-label="Matching tasks" role="region" className="max-h-72 divide-y divide-slate-100 overflow-auto">
      {!results.length && <p role="status" className="p-5 text-sm text-slate-600">{text?"No matching tasks.":filter==="Samples"?"No samples need attention.":"No tasks in this view."}</p>}
      {results.slice(0,expanded?results.length:5).map((t,i)=>{
        const late=(t.days??0)<0;
        return <Link href={t.href} prefetch={false} key={i} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-emerald-50">
          <span className="min-w-0 flex-1"><strong className="block">{t.label}</strong><span className="block truncate text-xs text-slate-600">{t.detail}</span></span>
          {t.blocked && <span className="text-xs font-semibold text-amber-800">Blocked</span>}
          {t.date && <span className={late?"text-xs font-semibold text-red-700":"text-xs text-slate-600"}>{late ? -Number(t.days)+"d late":t.days===0?"Today":t.date}</span>}
          <ArrowUpRight size={15} className="shrink-0 text-emerald-800"/>
        </Link>;
      })}
    </div>
    {results.length>5 && <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)} className="w-full border-t p-3 text-sm font-semibold text-emerald-700">{expanded?"Show fewer":"Show all "+results.length+" tasks"}</button>}
  </section>;
}
