import { Introduction, Capabilities, Questions } from "@/components/landing/ProductTour";
import tour from "@/components/landing/tour.module.css";
import Link from "next/link";
import { ArrowUpRight, ArrowDown, Check, PackageCheck, Scissors } from "lucide-react";
import Studio from "@/components/landing/Studio";
import styles from "./home.module.css";

const steps = [
  { name: "Sample tracking", title: "Which sample did the buyer approve?", text: "Follow fit comments, courier details and revisions from the first prototype to the pre-production sample. See what’s holding up the next run.", Icon: Check,
    rows: [["Fit sample", "Revision 02"], ["Buyer comments", "Shorten sleeve 2 cm"], ["PP sample", "Approved"]] },
  { name: "Production tracking", title: "How much is left to make?", text: "Turn the accepted quotation into an order. Compare daily output across stages and spot where work is piling up before it affects the ex-factory date.", Icon: Scissors,
    rows: [["Cutting", "5,000 pcs"], ["Stitching", "3,750 pcs"], ["Finishing", "1,500 pcs"]] },
  { name: "Quality & dispatch", title: "What’s ready to ship?", text: "Check inspection holds, packing lists and shipping documents. Release partial shipments and keep the outstanding balance in view.", Icon: PackageCheck,
    rows: [["Final inspection", "Passed"], ["Dispatched", "4,000 pcs"], ["Remaining", "1,000 pcs"]] },
];

function Brand(){
  return <a href="#top" className={styles.brand} aria-label="Threadline home">
    <svg viewBox="0 0 36 32" width="36" height="32" fill="none" aria-hidden="true">
      <path d="M3 14 11 4h22L23 16H12L3 28h12l7-9M3 21 13 9h10" stroke="currentColor" strokeWidth="3.6" strokeLinejoin="round"/>
    </svg>Threadline</a>;
}
function Start(){
  return <Link href="/sign-up" prefetch={false} className={styles.start}>Start free trial <ArrowUpRight size={19}/></Link>;
}
function ProductLinks(){
  return <>
    <a href="#features">Features</a>
    <a href="#setup">How it works</a>
    <a href="#pricing">Pricing</a>
    <a href="#buyer-portal">For buyers</a>
    <a href="#faq">FAQ</a>
  </>;
}
export default function Home(){
  return <main className={styles.home} id="top">
    <header className={styles.nav}>
      <Brand/>
      <nav aria-label="Product"><ProductLinks/></nav>
      <div><Link href="/sign-in" prefetch={false}>Sign in</Link><Start/></div>
    </header>
    <nav className={tour.quickLinks} aria-label="Product"><ProductLinks/></nav>
    <section className={styles.hero}>
      <div>
        <p className={styles.label}><i/> Apparel merchandising software</p>
        <h1><span><b>From sample</b></span><span><b>to <em>shipment.</em></b></span></h1>
      </div>
      <div className={styles.intro}>
        <p>Track sample approvals, factory output and delivery dates in one workspace for your buying house.</p>
        <div><Start/><a href="#demo">Try the demo <ArrowDown size={16}/></a></div>
        <small className={tour.trial}>14 days free for new offices</small>
      </div>
    </section>
    <Studio/>
    <div className={styles.ribbon} aria-hidden="true">
      {[0,1].map(n=><div key={n}>{["Buyer inquiries","Costing","Sample approvals","Production","Quality control","Dispatch"].map(t=><span key={t}>{t}<i/></span>)}</div>)}
    </div>
    <Introduction/>
    <section id="workflow" className={styles.flow}>
      <div data-rise><p className={styles.label}><i/> Workflow</p><h2>One style. Three checkpoints.</h2>
      <p>Start with a buyer inquiry, cost the style and follow the same order through dispatch.</p></div>
      {steps.map(({name,title,text,rows,Icon},i)=><article key={name} data-stack>
        <div><p className={styles.label}>0{i+1} / {name}</p><h3>{title}</h3><p>{text}</p></div>
        <div><div><Icon size={30}/><span>PO 4821 / Fleece hoodie</span></div>
        {rows.map(([key,value],r)=><div key={key}><span>{key}</span><strong>{value}</strong>
        {i===1 && <i style={{width:[100,75,30][r]+"%"}}/>}</div>)}</div>
      </article>)}
    </section>
    <Capabilities/>
    <section id="pricing" className={styles.price} data-rise>
      <p className={styles.label}><i/> Threadline Pro</p>
      <h2>$200 per office <em>per month.</em></h2>
      <p>Or $2,149 annually. Individual employee accounts are included. Try the full workspace free for 14 days.</p>
      <ul className={tour.included}>{["Sample revisions & approvals","Orders & production tracking","Team assignments","Buyer portal","Costing & invoices","Quality & dispatch"].map(item=><li key={item}><Check size={18}/>{item}</li>)}</ul><Start/>
    </section>
    <Questions/>
    <section className={tour.section+" "+tour.final}>
      <h2 data-rise>Bring your next order into Threadline.</h2>
      <p>Start with one style and invite your team to follow it from sample to shipment.</p>
      <Start/><a href="#demo">Try the demo</a>
    </section>
    <footer><Brand/><span>© 2026 Threadline</span><a href="mailto:support@threadline.dev">support@threadline.dev</a><a href="#top">Back to top ↑</a></footer>
  </main>;
}
