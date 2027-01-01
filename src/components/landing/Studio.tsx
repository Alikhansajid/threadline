"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { ArrowDown, Plus } from "lucide-react";
import s from "../../app/home.module.css";

const frames = (frame:number)=>"/sequence/ezgif-frame-"+String(frame).padStart(3,"0")+".webp";
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const stages=["Sample review","Panel cutting","Assembly","Ready to ship"];

export default function Studio(){
  const ref=useRef<HTMLElement>(null);
  useEffect(()=>{
    const section=ref.current!;
    const main=section.closest("main")!;
    const screen=section.querySelector("canvas")!;
    const context=screen.getContext("2d");
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const saving=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData;
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting)entry.target.setAttribute("data-in","");
    }),{rootMargin:"0px 0px -6% 0px"});
    main.querySelectorAll("[data-rise],[data-stack]").forEach(el=>observer.observe(el));
    const cards=Array.from(main.querySelectorAll<HTMLElement>("[data-stack]"));
    const labels=Array.from(section.querySelectorAll<HTMLElement>("[data-stage]"));
    const cache=new Map<number,HTMLImageElement>();
    let wanted=1, displayed=1, pending=0, stopped=false, raf=0, current=0, lastTime=0;
    const stride=matchMedia("(max-width: 760px)").matches?4:2;
    const queue:number[]=[];
    // Only decode frames near the playhead. Keep the last good frame during fast jumps.
    function pump(){
      while(!stopped && pending<3 && queue.length){
        const index=queue.shift()!;
        if(cache.has(index))continue;
        const img=new window.Image();
        cache.set(index,img);
        pending++;
        img.decoding="async";
        img.onload=img.onerror=()=>{
          pending--;
          if(stopped)return;
          if(img.naturalWidth && Math.abs(index-wanted)<Math.abs(displayed-wanted)){
            context?.drawImage(img,0,0,screen.width,screen.height);
            displayed=index;
          }
          pump();
        };
        img.src=frames(index);
      }
    }
    function seek(index:number){
      if(index===wanted)return;
      const direction=index>wanted?stride:-stride;
      wanted=index;
      queue.length=0;
      for(const [key,img] of cache)if(img.complete && Math.abs(key-index)>stride*5)cache.delete(key);
      for(const n of [0,1,2,-1,3,4]){
        const key=index+n*direction;
        if(key<1||key>199)continue;
        const image=cache.get(key);
        if(!image)queue.push(key);
        else if(image.naturalWidth && Math.abs(key-index)<Math.abs(displayed-index)){
          context?.drawImage(image,0,0,screen.width,screen.height);
          displayed=key;
        }
      }
      if(index===1){context?.clearRect(0,0,screen.width,screen.height);displayed=1}
      pump();
    }
    function update(time:number){
      raf=0;
      const bounds=section.getBoundingClientRect();
      const pin=screen.parentElement!.offsetHeight;
      const top=parseFloat(getComputedStyle(screen.parentElement!).top);
      const target=clamp((top-bounds.top)/Math.max(1,bounds.height-pin));
      const dt=Math.min(60,time-lastTime);
      lastTime=time;
      current+= (target-current)*(1-Math.exp(-dt/80));
      if(Math.abs(target-current)<.0006)current=target;
      main.style.setProperty("--read",String(clamp(scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))));
      if(!motion.matches){
        const entry=clamp((bounds.top-82)/innerHeight);
        const zoom=1.025+.24*Math.sin(current*2*Math.PI)**2;
        section.style.setProperty("--zoom",String(zoom));
        section.style.setProperty("--inset",entry*6+"%");
        section.style.setProperty("--progress",String(current));
        const reveal=clamp((current-.35)/.055)*clamp((.54-current)/.05);
        section.style.setProperty("--cut",String(reveal));
        const active=current<.22?0:current<.48?1:current<.81?2:3;
        labels.forEach((label,i)=>label.toggleAttribute("data-current",i===active));
        if(!saving && context)seek(1+stride*Math.round(current*196/stride));
        cards.forEach((card,i)=>{
          const next=cards[i+1];
          const depth=next?clamp(1-(next.getBoundingClientRect().top-120)/innerHeight):0;
          card.style.setProperty("--depth",String(depth));
        });
        if(current!==target)request();
      }
    }
    function request(){if(!raf)raf=requestAnimationFrame(update)}
    function configure(){
      main.toggleAttribute("data-motion",!motion.matches);
      section.toggleAttribute("data-static",!!saving);
      request();
    }
    configure();
    window.addEventListener("scroll",request,{passive:true});
    window.addEventListener("resize",request);
    motion.addEventListener("change",configure);
    return ()=>{
      stopped=true;
      cancelAnimationFrame(raf);
      cache.clear();
      observer.disconnect();
      window.removeEventListener("scroll",request);
      window.removeEventListener("resize",request);
      motion.removeEventListener("change",configure);
    };
  },[]);
  return <section className={s.track} ref={ref} aria-label="Garment production example">
    <figure className={s.studio}>
      <Image src={frames(1)} alt="Charcoal fleece hoodie" width={1920} height={1080} sizes="(max-width: 760px) 100vw, (max-width: 1440px) 94vw, 1340px" preload/>
      <canvas width={1440} height={810} aria-hidden="true"/>
      <div className={s.cut} aria-hidden="true">
        <span className={s.label}>Sample approved</span>
        <strong>5,000 <em>pieces.</em></strong>
      </div>
      <figcaption><span className={s.label}><Plus size={16}/> Style 4821</span>
        <strong>Fleece hoodie</strong><span>Charcoal / 320 GSM</span></figcaption>
      <div className={s.phase} aria-hidden="true">
        {stages.map((stage,i)=><span key={stage} data-stage="" data-current={i===0?"":undefined}>0{i+1} / {stage}</span>)}
      </div>
      <a className={s.skip} href="#workflow">Skip to workflow <ArrowDown size={16}/></a>
      <div className={s.meter} aria-hidden="true"/>
    </figure>
  </section>;
}
