import {mkdirSync,appendFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import sharp from "sharp";
import {setTimeout as wait} from "node:timers/promises";

export async function inspect({dir,origin,role,evaluate:read,resize,send,ids,guest=false,trace={}}){
  // Access redirects can replace the document between navigation and the first measurement.
  const evaluate=async expression=>{
    for(let i=0;;i++)try{return await read(expression)}catch(error){
      if(i>=12||/\.click\(/.test(expression))throw error;
      await wait(150);
    }
  };
  const out=join(dir,"extended",role);
  mkdirSync(out,{recursive:true});
  if(guest||role!=="owner")writeFileSync(join(out,"review.jsonl"),"");
  const office=["","inquiries","inquiries/ui-inquiry","orders","orders/new","orders/"+ids.order,"orders/"+ids.order+"/edit","progress","shipments","teams","teams?view=setup","operations","operations/suppliers","merchandising",...["sample","ta","quote","bom","packing","audit","orders"].map(t=>"merchandising?tab="+t),"merchandising/quotations/"+ids.quote,"merchandising/packing/new",...["","/edit","/print"].map(t=>"merchandising/packing/"+ids.pack+t),"costing","costing/new","costing/ui-cost","costing/ui-cost/print","invoices","invoices/new","invoices/ui-invoice/edit"];
  if(role==="owner")office.push("settings","settings/notifications","settings/stages","inventory","inventory?tab=yarn","ownership","billing","billing/success","buyer-mode","fabric");
  const pages=guest?["sign-in","sign-up","forgot-password","reset-password","verify-email","invite-check","invite-accept","invite-accepted"]:role==="floor"?["production"]:role==="buyer"?["buyer-portal","buyer-portal/inquiries","buyer-portal/inquiries/new","buyer-portal/inquiries/ui-inquiry","buyer-portal/orders/"+ids.shared,"buyer/onboarding"]:office.map(s=>"dashboard"+(s?"/"+s:"")).concat(role==="owner"?["onboarding"]:[]);
  if(guest)pages.push("reset-password?token=fixture");
  if(role==="newcomer")pages.splice(0,pages.length,"onboarding");
  if(!guest && ids.invite)pages.push("invite-check");
  const log=row=>appendFileSync(join(out,"review.jsonl"),JSON.stringify(row)+"\n");
  for(const route of pages){
    trace.page=route;
    const url=origin+"/"+(!guest&&route==="invite-check"&&ids.invite?"invite-accept?token="+ids.invite:route);
    const open=async()=>{
      await send("Page.navigate",{url});
      for(let i=0;i<110;i++){
        await wait(65);
        if(await evaluate("document.readyState==='complete' && document.body?.innerText.trim().length>10"))break;
      }
      await wait(300);
    };
    const snap=async(label="")=>{
      for(const w of [1440,390]){
        await resize(w);await wait(90);
        const data=await evaluate(`(()=>{
          const shown=e=>e.getClientRects().length&&e.clientWidth;
          const overflow=[...document.querySelectorAll("body,main,header,section,form,h1,h2,button,div.fixed,dialog,[role=dialog]")].filter(e=>shown(e)&&e.scrollWidth-e.clientWidth>4&&!['auto','scroll'].includes(getComputedStyle(e).overflowX)).map(e=>e.tagName+'.'+e.className.slice(0,24)+' '+(e.scrollWidth-e.clientWidth)).slice(0,6);
          const buttons=[...document.querySelectorAll("button")].filter(shown).map(e=>e.innerText.trim()||e.title||e.ariaLabel).filter(Boolean);
          return {path:location.pathname+location.search.split('&')[0].slice(0,22),heading:(document.querySelector('main h1,main h2,h1')?.innerText||document.body.innerText).slice(0,55),overflow,inputs:[...document.querySelectorAll('input,select,textarea')].filter(shown).length,buttons:[...new Set(buttons)].slice(0,45),dialog:!![...document.querySelectorAll('dialog[open],[role=dialog],.fixed.inset-0')].find(shown)}
        })()`);
        const name=(route+label).replace(/[^a-z0-9-]/gi,"_")+"-"+w;
        log({route,label,w,name,...data});
        if(/Something went wrong|Application error/i.test(data.heading))throw Error("Error screen "+role+" "+route);
        if(role==="owner"||role==="buyer"||role==="floor"||data.overflow.length||process.argv.includes("--all-images")){
          const png=Buffer.from((await send("Page.captureScreenshot",{format:"jpeg",quality:78})).data,"base64");
          writeFileSync(join(out,name+".jpg"),png);
          await sharp(png).resize(w===390?180:360).jpeg().toFile(join(out,name+"-sm.jpg"));
        }
      }
    };
    await resize(1440);await open();await snap();
    if(role==="newcomer"){
      for(const [index,name] of ["owner","buyer"].entries()){
        if(index)await open();
        for(let step=0;step<50;step++){
          if(await evaluate("document.querySelectorAll('h3').length>=2"))break;
          await wait(100);
        }
        await evaluate("document.querySelectorAll('h3')["+index+"].click()");
        await wait(100);
        await evaluate("Array.from(document.querySelectorAll('button')).find(b=>b.innerText.trim()==='Continue').click()");
        await wait(300);
        if(!await evaluate("!!document.querySelector('form input')"))throw Error("Missing "+name+" onboarding form");
        await snap("-"+name);
      }
      continue;
    }
    if((await evaluate("location.pathname"))!=="/"+route.split("?")[0])continue;
    const triggers=["Sample 360","Edit role","Add Stage to Library","Create Quotation","Add External Factory","Add External Order","Download Report","Quick stage breakdown by style","Add Supplier","Styles & Specs (0)","Tech Packs & Files (0)","Supplier Discussion (0)","Communications (0)","Audit Timeline","Buyer Requirements & Specs (0)","Add Another Style","Pricing & Export","Accessories","CMT & Embellishment","Fabric Consumption","Yarn & Processing","Miscellaneous","Log Progress","Invite Member","Add Stage","Add Fabric","Add Yarn","Add Supplier","New Supplier","Request Sample","Generate T&A Schedule","New Inquiry","New Quotation","Calculate Style BOM","View Invoice","New Team","Add Item","Detailed overview","Delete","Import from Excel","Add Style","New Sample","Convert to invoice","Add milestone","Add Material","Create Stage","Add a stage","New stage","Add new stage","New inquiry"];
    const sections=async(selector,prefix)=>{
      await resize(390);
      const choices=await evaluate("Array.from(document.querySelector("+JSON.stringify(selector)+")?.options||[],o=>[o.value,o.textContent])");
      if(!choices.length)throw Error("Missing phone selector "+prefix);
      for(const [value,title] of choices.slice(1)){
        await resize(390);
        await evaluate("(()=>{const s=document.querySelector("+JSON.stringify(selector)+");s.value="+JSON.stringify(value)+";s.dispatchEvent(new Event('change',{bubbles:true}))})()");
        await wait(200);
        if(await evaluate("document.querySelector("+JSON.stringify(selector)+").value")!==value)throw Error("Section selection failed "+title);
        await snap("-"+prefix+"-"+title.replace(/ \(\d+\)$/,""));
      }
    };
    await resize(1440);
    const available=await evaluate("Array.from(document.querySelectorAll('button')).filter(e=>e.clientWidth&&!e.disabled).map(e=>e.innerText.trim()||e.title||e.ariaLabel)");
    for(const text of new Set(available.filter(t=>t&&triggers.some(s=>s.toLowerCase()===t.toLowerCase())))){
      if(text==="Add Supplier" && !route.includes("suppliers"))continue;
      if(text==="Delete"&&!route.startsWith("dashboard/orders/"))continue;
      await resize(1440);
      await evaluate("Array.from(document.querySelectorAll('button')).find(e=>e.clientWidth&&(e.innerText.trim()||e.title||e.ariaLabel)==="+JSON.stringify(text)+")?.click()");
      await wait(470);await snap("-"+text);
      if(text==="Detailed overview" && role==="owner" && await evaluate("!!document.querySelector('.tl-detail')")){
        await sections(".tl-detail label select","order");
      }
      if(text==="Sample 360"){
        if(role==="owner"){
          await sections(".tl-detail label select","sample");
          await evaluate("(()=>{const s=document.querySelector('.tl-detail label select');s.value='tasks';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
          await wait(200);
        }
        for(const action of ["+ Add Task","Dispatch via Courier","New Revision","Hold","Perform Internal Review","Buyer Review / Decision"]){
          const clicked=await evaluate("(()=>{const btn=Array.from(document.querySelectorAll('.tl-detail button')).find(b=>b.innerText.trim()==="+JSON.stringify(action)+"&&!b.disabled);btn?.click();return !!btn})()");
          if(!clicked)continue;
          await wait(240);await snap("-sample-"+action);
          await send("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
          await send("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
          await wait(160);
        }
      }
      if(text==="Pricing & Export"&&route==="dashboard/costing/new"){
        if(!await evaluate("document.body.innerText.includes('Pending rate')"))throw Error("Missing exchange rate prompt");
        await evaluate("document.querySelector('[aria-label=\"Conversion rate\"]').focus()");
        await send("Input.insertText",{text:"0.0036"});await wait(150);
        if(await evaluate("document.body.innerText.includes('Pending rate')"))throw Error("Manual exchange rate ignored");
      }
      if(await evaluate("!!document.querySelector('dialog.tl-dialog[open]')")){
        await send("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
        await send("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
        await wait(130);
        if(await evaluate("!!document.querySelector('dialog.tl-dialog[open]')"))throw Error("Escape failed "+route+" "+text);
      }else if(!route.includes("costing") || text.toLowerCase()==="convert to invoice")await open();
    }
  }
  console.log(role,pages.length,"pages",guest?"guest":"signed in");
}
