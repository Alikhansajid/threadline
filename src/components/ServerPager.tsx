"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition, useEffect, useRef } from "react";
import { pageNumber } from "@/lib/paging";

export function useListRoute(pageKey="page", searchKey="q"){
  const params=useSearchParams();
  const router=useRouter();
  const [pending,transition]=useTransition();
  const value=params.get(searchKey)??"";
  const [draft,setDraft]=useState(value);
  const last=useRef(value);
  const timer=useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  const [seen,setSeen]=useState(value);
  if(seen!==value){
    setSeen(value);
    if(draft===seen) setDraft(value);
  }
  function change(patch:Record<string,string>,push=false) {
    clearTimeout(timer.current);
    const next=new URLSearchParams(window.location.search);
    if(!(pageKey in patch))next.delete(pageKey);
    if(searchKey in patch && next.has("sampleId"))next.delete("sampleId");
    for(const [k,v] of Object.entries(patch)) {
      if(v)next.set(k,v);else next.delete(k);
    }
    const url=window.location.pathname+"?"+next.toString()+window.location.hash;
    transition(()=>push ? router.push(url,{scroll:false}) : router.replace(url,{scroll:false}));
  }
  function search(value:string) {
    setDraft(value);
    last.current=value;
    clearTimeout(timer.current);
    timer.current=setTimeout(()=>change({[searchKey]:last.current.trim()}),250);
  }
  return {params,pending,change,search,draft,value};
}

export function ServerPager({total,label,field="page",size=10}:{total:number;label:string;field?:string;size?:number}){
  const {params,pending,change}=useListRoute(field);
  const page=pageNumber(params.get(field));
  const pages=Math.max(1,Math.ceil(total/size));
  if(pages===1 && page===1)return null;
  const button="rounded-lg border bg-white px-3 py-2.5 enabled:hover:bg-emerald-50 disabled:opacity-40";
  return <nav aria-label={label+" pages"} aria-busy={pending} className="my-3 flex flex-wrap items-center justify-end gap-3 text-xs font-semibold text-slate-700">
    <span className="mr-auto">{total.toLocaleString("en-US")} {label}</span>
    <button type="button" className={button} disabled={pending||page<=1} onClick={()=>change({[field]:String(Math.min(pages,page-1))},true)}>Previous</button>
    <span role="status">{pending?"Loading…":"Page "+page+" of "+pages}</span>
    <button type="button" className={button} disabled={pending||page>=pages} onClick={()=>change({[field]:String(page+1)},true)}>Next</button>
  </nav>;
}
