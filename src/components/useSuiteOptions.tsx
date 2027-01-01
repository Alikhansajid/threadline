"use client";
import { useEffect, useState } from "react";
import { suiteOptions } from "@/app/actions/suite-options";
import { useSearch } from "./useSearch";

type Result=Awaited<ReturnType<typeof suiteOptions>>;
export function useSuiteOptions<K extends "orders"|"inquiries"|"costings">(key:K,enabled:boolean,selected:string) {
  const kind=key==="orders"?"order":key==="costings"?"costing":"inquiry";
  const [q,setQ,input]=useSearch();
  const [page,setPage]=useState(1);
  type Item=NonNullable<Result[K]>[number];
  const [items,setItems]=useState<Item[]>([]);
  const [error,setError]=useState(false);
  const [loaded,setLoaded]=useState("");
  const request=JSON.stringify([q,page]);
  useEffect(()=>{
    if(!enabled)return;
    let live=true;
    suiteOptions(kind,q,String(page)).then(data=>{
      if(live){
        setItems((data[key]??[]) as Item[]);
        setLoaded(request);
        setError(false);
      }
    }).catch(()=>{if(live)setError(true);});
    return ()=>{live=false;};
  },[enabled,key,kind,page,q,request]);
  const [saved,setSaved]=useState<Item>();
  const rows=items.slice(0,10);
  const current=rows.find(r=>r.id===selected);
  if(current && current!==saved)setSaved(current);
  const choices=saved && selected===saved.id && !current ? [saved,...rows] : rows;
  const controls=enabled && <div className="my-1 flex flex-wrap items-center gap-1 text-xs">
    <input type="search" className="w-full min-w-0 rounded-lg border p-2" aria-label={"Search "+key} value={input}
      placeholder={"Search "+key} onChange={e=>{setQ(e.target.value);setPage(1)}}/>
    {error?<span role="alert">Could not load options. Reopen to retry.</span>:loaded!==request?<span>Loading...</span>:
    <>{page>1 && <button type="button" onClick={()=>setPage(page-1)}>Previous</button>}
    {!rows.length && "No matches"}
    {items.length>10 && <button type="button" className="ml-auto underline" onClick={()=>setPage(page+1)}>More {key}</button>}</>}
  </div>;
  return {choices,controls};
}
