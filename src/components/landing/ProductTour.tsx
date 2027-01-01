import Link from "next/link";
import { ArrowUpRight, Check, ClipboardList, Calculator, Shirt, CalendarDays, Layers, Boxes, Truck, FileText, Mail, Plus } from "lucide-react";
import ProductionDemo from "./ProductionDemo";
import s from "./tour.module.css";
import home from "../../app/home.module.css";

const problems=[
  ["“Any update on my order?”","The buyer asks how many pieces are ready. Your merchandiser calls the factory, checks a sheet and types out another update.","Share the order so the buyer can check the latest recorded counts."],
  ["“Which sample was approved?”","The fit notes are in a chat, the courier number is in an email and the factory has two versions of the same style.","Keep revisions, comments and approval decisions together for each sample."],
  ["“Did the full order ship?”","The packing list says 5,000 pieces. The first truck took 4,000. A single completed checkbox hides the difference.","Record each dispatch and see the 1,000 pieces still due."],
];

const tools=[
  [ClipboardList,"Buyer inquiries","Capture specifications, size breakdowns and target prices. Assign a merchandiser and follow the discussion through quotation."],
  [Calculator,"Costing & quotations","Build up fabric, trims, CMT and logistics costs. Compare FOB and DDP prices, submit for approval and quote different quantities."],
  [Shirt,"Sample room","Follow development, fit and pre-production samples. Track revisions, delivery and buyer feedback. Keep production on hold when a required approval is missing."],
  [CalendarDays,"Time & action","Apply a milestone template to an order. Follow planned dates and completed tasks to see what needs attention before the ex-factory date."],
  [Layers,"Materials & purchasing","Calculate a bill of materials for a style. Send a purchase request for approval, issue it and record receipts as supplies arrive."],
  [Boxes,"Yarn & fabric stock","Look up yarn by count, supplier or lot. Track fabric in metres, adjust stock and see which materials are running low."],
  [Truck,"Supplier follow-up","Record orders placed with outside factories, assign a person to follow up and review the latest supplier reports against delivery dates."],
  [FileText,"Packing & invoices","Prepare carton breakdowns, review inspection holds and record shipping documents. Create printable invoices with order and buyer details."],
  [Mail,"Buyer notifications","Send progress updates to buyers and use the office notification log to check delivery status when someone misses an email."],
] as const;

const questions=[
  ["Who is Threadline for?","Buying houses, apparel exporters and factory merchandising offices can use the workspace. A merchandising team can coordinate sampling and suppliers while production staff report output on assigned orders."],
  ["Do buyers need an account?","Yes. Buyers sign in and accept the orders shared with them. The buyer portal keeps internal costing and office notes out of their view."],
  ["Can I import an Excel purchase order?","Yes. Upload an .xlsx or .xls file when creating an order. Threadline reads the first worksheet and previews the fields it recognises. Review the style and quantity breakdown and fill in any missing details before saving."],
  ["Do I have to use all nine production stages?","No. The nine stages above illustrate one T-shirt order. Office owners can configure stage templates for different production processes."],
  ["Can I track samples before a bulk order exists?","Yes. Start a sample request in Merchandising, track revisions and record feedback before committing to bulk production."],
  ["Who can see my office’s orders?","Access depends on office membership, role and assignment. Management can review office work, team leaders follow their teams and merchandisers see their own orders. Additional access can be granted for specific work."],
  ["What happens when the trial ends?","A new office starts with 14 days of trial access. Once the trial expires, the office needs an active subscription to continue. The owner manages the plan in Billing."],
  ["How do I manage or cancel a subscription?","For subscriptions purchased through checkout, the office owner can open the customer portal from Billing to manage payment details or cancel. For a manually activated plan, contact support."],
];

function Heading({label,title,copy}:{label:string;title:string;copy?:string}){
  return <div className={s.heading} data-rise>
    <p className={home.label}><i/>{label}</p><h2>{title}</h2>{copy && <p>{copy}</p>}
  </div>;
}

export function Introduction(){
  return <>
    <section className={s.section}>
      <Heading label="The daily follow-up" title="Three questions that slow down an office."/>
      <div className={s.problems}>{problems.map(([title,old,now],i)=><article key={title} data-rise>
        <small>0{i+1}</small><h3>{title}</h3><p>{old}</p><div><Check size={20}/>{now}</div>
      </article>)}</div>
    </section>
    <section className={s.section+" "+s.dark} id="demo">
      <Heading label="Interactive demo · Example data" title="Where are those 1,500 tees?" copy="Select a stage to inspect its output. Add a bundle of 75 stitched pieces and watch the count change. The other stages keep their own totals."/>
      <ProductionDemo/>
      <p className={s.note}>Each percentage measures one stage. A stitched garment still needs finishing, inspection and packing before it can ship. Demo changes stay on this page.</p>
    </section>
    <section id="setup" className={s.section}>
      <Heading label="How it works" title="Set up your first order."/>
      <ol className={s.setup}>{[
        ["Bring in the PO","Enter the order manually, review an Excel import or convert an accepted quotation. Check the sizes, colours, quantities and delivery date."],
        ["Assign the work","Choose the responsible merchandiser and production stages. Assign reporting staff, then log output for each style as the factory completes it."],
        ["Invite your buyer","Share the order with the buyer’s account. Once they accept, they can check progress in their portal while your team handles approvals and dispatch."],
      ].map(([title,body],i)=><li key={title} data-rise><span>0{i+1}</span><h3>{title}</h3><p>{body}</p></li>)}</ol>
    </section>
  </>;
}

export function Capabilities(){
  return <>
    <section className={s.section+" "+s.paper} id="features">
      <Heading label="Features" title="The work behind each order." copy="From the first fabric estimate to the last invoice, each department has a part to play."/>
      <div className={s.grid}>{tools.map(([Icon,title,body])=><article key={title} data-rise>
        <Icon size={30} strokeWidth={1.6}/><h3>{title}</h3><p>{body}</p>
      </article>)}</div>
    </section>
    <section id="security" className={s.section+" "+s.roles}>
      <Heading label="Teams & permissions" title="Who needs to see what?"/>
      <div>{[
        ["MD & marketing head","Review office-wide orders, overdue work and pricing decisions waiting for approval."],
        ["Team leader","See the orders assigned to your team and follow up on milestones across merchandisers."],
        ["Merchandiser & assistant","Manage your own orders and follow-ups. Give an assistant access to specific work or arrange temporary cover."],
        ["Production staff","Open assigned jobs and report quantities by style and stage. Required sample approvals and quality holds help prevent premature updates."],
      ].map(([role,body])=><div key={role} data-rise><h3>{role}</h3><p>{body}</p></div>)}</div>
    </section>
    <section id="buyer-portal" className={s.section+" "+s.buyers}>
      <div><Heading label="For buyers" title="Check your order before you call." copy="Submit inquiries, review quotations and request revisions. Once a supplier shares an order, sign in to check quantities and deadlines across suppliers."/>
        <Link href="/sign-in" prefetch={false} className={home.start}>Buyer sign in <ArrowUpRight size={18}/></Link>
        <a className={s.recommend} href="mailto:?subject=Track%20our%20orders%20in%20Threadline&body=Could%20we%20use%20Threadline%20to%20share%20sample%20updates%20and%20production%20progress%3F">Recommend to a supplier <Mail size={16}/></a>
      </div>
      <aside data-rise><p className={home.label}>Example buyer view</p>
        {[
          ["3268","Men’s basic tee","Stitching","975 of 1,500",65],
          ["3257","Women’s polo","Packing","500 of 500",100],
          ["3281","Kids’ hoodie","Cutting","450 of 1,500",30],
        ].map(([po,name,stage,qty,pct])=><div key={po}><small>PO #{po}</small>
          <h3>{name}<span>{pct}%</span></h3><i><b style={{width:pct+"%"}}/></i>
          <p>{stage}<span>{qty} pcs</span></p></div>)}
      </aside>
    </section>
  </>;
}

export function Questions(){
  return <section className={s.section+" "+s.roles} id="faq">
    <Heading label="FAQ" title="Before you start."/>
    <div>{questions.map(([title,body])=><details key={title}>
      <summary>{title}<Plus size={21}/></summary><p>{body}</p>
    </details>)}</div>
  </section>;
}
