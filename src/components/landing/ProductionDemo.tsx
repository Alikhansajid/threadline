"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import s from "./tour.module.css";

const stages = [
  ["Cutting", 1500, "All panels are cut. Bundles are ready for printing."],
  ["Printing", 1500, "The complete batch has cleared printing."],
  ["Stitching", 975, "Compare stitched units with printed panels before assigning the next bundle."],
  ["Trimming", 850, "Remove loose threads and check seams before washing."],
  ["Washing", 800, "Count washed pieces separately from the bundles waiting for a wash."],
  ["Finishing", 725, "Check measurements and pressing against the approved sample."],
  ["Inspection", 700, "Record the inspected quantity. Shipment release still requires a quality decision."],
  ["Packing", 600, "Use the packing list to check size and colour quantities by carton."],
  ["Dispatch", 0, "No pieces have shipped yet. Check the release and shipping documents before dispatch."],
] as const;
const format = new Intl.NumberFormat("en-US");

export default function ProductionDemo(){
  const [index,setIndex]=useState(2);
  const [extra,setExtra]=useState(0);
  const rows=stages.map(([name,count,detail],i)=>({name,detail,qty:count+(i===2?extra:0)}));
  const {name,qty,detail}=rows[index];
  const percent=Math.round(qty/15);
  return <div className={s.demo}>
    <div className={s.demoHead}><strong>PO #3262 · Men’s basic tee</strong><span>1,500 units</span></div>
    <div className={s.demoBody}>
      <div className={s.stages} role="group" aria-label="Choose a production stage">
        {rows.map((row,i)=><button key={row.name} type="button" aria-pressed={index===i} onClick={()=>setIndex(i)}>
          <small>0{i+1}</small><span>{row.name}</span><i><b style={{width:row.qty/15+"%"}}/></i>
          <span>{format.format(row.qty)}</span>
        </button>)}
      </div>
      <div className={s.readout}>
        <div className={s.controls}><span>Stage 0{index+1} / 09</span>
          <button aria-label="Previous stage" onClick={()=>setIndex(index-1)} disabled={!index}><ArrowLeft size={18}/></button>
          <button aria-label="Next stage" onClick={()=>setIndex(index+1)} disabled={index===8}><ArrowRight size={18}/></button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <strong>{percent}%</strong>
          <h3>{name}</h3>
          <p>{format.format(qty)} completed · {format.format(1500-qty)} remaining</p>
          <p>{detail}</p>
        </div>
        <div className={s.controls}>
          <button disabled={extra===525} onClick={()=>{setIndex(2);setExtra(Math.min(525,extra+75))}}>
            {extra===525?"Stitching complete":"+ 75 stitched units"}
          </button>
          <button aria-label="Reset demo" onClick={()=>{setExtra(0);setIndex(2)}}><RotateCcw size={17}/></button>
        </div>
      </div>
    </div>
  </div>;
}
