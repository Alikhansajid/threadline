import {spawn} from "node:child_process";
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {once} from "node:events";
import {setTimeout as delay} from "node:timers/promises";
import sharp from "sharp";
import assert from "node:assert/strict";

export async function review({origin,role,password,root,ids}){
  if(process.env.THREADLINE_LOOKUP_ONLY && role!=="owner") return;
  const syntheticEmail=role+"@example.invalid";
  if(role==="viewer")role="buyer";
  assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
  assert.match(role,/^[a-z]+$/);
  const dir=join(root,".next","role-review");
  mkdirSync(dir,{recursive:true});
  const profile=mkdtempSync(join(dir,"profile-"));
  const browser=spawn("C:/Program Files/Google/Chrome/Application/chrome.exe",[
    "--headless=new","--no-first-run","--disable-background-networking","--disable-sync",
    "--disable-extensions","--remote-debugging-pipe","--user-data-dir="+profile,
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1","about:blank"
  ],{stdio:["ignore","ignore","ignore","pipe","pipe"],windowsHide:true});
  let id=0,buffer="",sessionId;
  const pending=new Map(),errors=[];
  const trace={page:"login"};
  const exceptions=new Map();
  browser.stdio[4].setEncoding("utf8");
  browser.stdio[4].on("data",chunk=>{
    const parts=(buffer+chunk).split("\0");buffer=parts.pop();
    for(const raw of parts){
      const msg=JSON.parse(raw);
      if(msg.method==="Runtime.exceptionThrown"){
        const info=msg.params.exceptionDetails;
        const kind=info.exception?.description?.match(/Minified React error #\d+|NEXT_HTTP_ERROR_FALLBACK|NEXT_REDIRECT|AbortError|Failed to fetch|ChunkLoadError|hydration/i);
        exceptions.set(info.exceptionId,trace.page+" runtime "+(kind?.[0]||info.exception?.className));
      }
      // Chrome retracts a provisional unhandled rejection if a handler attaches later.
      if(msg.method==="Runtime.exceptionRevoked")exceptions.delete(msg.params.exceptionId);
      if(msg.method==="Runtime.consoleAPICalled" && msg.params.type==="error") {
        const arg=msg.params.args[0];
        const code=String(arg?.description||arg?.value).match(/Minified React error #\d+|hydration|ChunkLoadError|AbortError|not found|ERR_[A-Z_]+|Failed to fetch/i);
        errors.push(trace.page+" console "+(code?.[0]||arg?.className||arg?.type));
      }
      if(msg.id)pending.get(msg.id)?.(msg);
    }
  });
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    const seq=++id;
    const timer=setTimeout(()=>reject(Error("Browser timeout "+method)),30000);
    pending.set(seq,msg=>{clearTimeout(timer);pending.delete(seq);if(msg.error)reject(Error(method+" failed"));else resolve(msg.result)});
    browser.stdio[3].write(JSON.stringify({id:seq,method,params,sessionId})+"\0");
  });
  try{
    const {targetId}=await send("Target.createTarget",{url:"about:blank"});
    sessionId=(await send("Target.attachToTarget",{targetId,flatten:true})).sessionId;
    await send("Runtime.enable");
    await send("Page.enable");
    const evaluate=async expression=>{
      const result=await send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});
      if(result.exceptionDetails)throw Error("UI evaluation failed "+role+" "+expression.slice(0,90));
      return result.result.value;
    };
    const resize=width=>send("Emulation.setDeviceMetricsOverride",{width,height:width<500?844:950,deviceScaleFactor:1,mobile:false});
    const capture=async (width,tag)=>{
      await delay(350);
      const result=await send("Page.captureScreenshot",{format:"png"});
      const png=Buffer.from(result.data,"base64");
      writeFileSync(join(dir,role+tag+".png"),png);
      await sharp(png).resize(width<500?195:420).png().toFile(join(dir,role+tag+"-sm.png"));
      const issues=await evaluate(`[...document.querySelectorAll('body,main,section,header,button,h1,h2')].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+3).map(e=>e.tagName+":"+e.clientWidth+"/"+e.scrollWidth).slice(0,5)`);
      assert.deepEqual(issues,[],role+tag+" overflow "+issues.join(", "));
    };
    await resize(1440);
    if(ids && role==="owner"){
      const {inspect}=await import("./inspect-workspace.mjs");
      await inspect({dir,origin,role,evaluate,resize,send,ids,guest:true});
      await resize(1440);
    }
    if(!ids && role==="owner"){
      await send("Page.navigate",{url:origin+"/"});
      for(let i=0;i<80;i++){
        if(await evaluate("document.querySelector('figure') && document.readyState==='complete'")) break;
        await delay(200);
      }
      assert(await evaluate("document.querySelector('figure')?.innerText.includes('Fleece hoodie')"));
      for(const width of [1440,820,390]){
        await resize(width);
        await capture(width,"-landing-"+width);
      }
      assert(await evaluate("[...document.images].every(i=>i.complete && i.naturalWidth>0)"));
      console.log("Landing images and responsive layout passed");
      await resize(1440);
    }
    const path=role==="newcomer"?"/onboarding":role==="floor"?"/production":role==="buyer"?"/buyer-portal":"/dashboard";
    await send("Page.navigate",{url:origin+"/sign-in?callbackUrl="+encodeURIComponent(path)});
    for(let i=0;i<90;i++){
      if(await evaluate("document.readyState==='complete' && !!document.querySelector('input[type=password]')")) break;
      await delay(200);
    }
    await delay(550);
    if(role==="owner") {
      await capture(1440,"-login");
      await resize(390);
      await capture(390,"-login-phone");
      await resize(1440);
    }
    for(const [type,value] of [["email",syntheticEmail],["password",password]]){
      await evaluate("document.querySelector('input[type="+type+"]').focus()");
      await send("Input.insertText",{text:value});
    }
    await evaluate("document.querySelector('button[type=submit]').click()");
    for(let i=0;i<90;i++){
      if(await evaluate("location.pathname==="+JSON.stringify(path)))break;
      await delay(200);
    }
    assert.equal(await evaluate("location.pathname"),path,role+" browser login");
    if(role==="owner" && process.argv.includes("--timings")){
      await resize(440);
      await send("Network.enable");
      await send("Network.setCacheDisabled",{cacheDisabled:true});
      for(const route of ["/dashboard/costing","/dashboard"]){
        const runs=[];
        for(let i=0;i<4;i++){
          await send("Page.navigate",{url:origin+route});
          for(let n=0;n<100;n++){
            await delay(100);
            if(await evaluate("location.pathname==="+JSON.stringify(route)+" && document.readyState==='complete' && !!document.querySelector('main h1,main h2') && performance.getEntriesByName('first-contentful-paint').length>0"))break;
          }
          const stats=await evaluate(`(()=>{
            const scripts=performance.getEntriesByType("resource").filter(r=>r.initiatorType==="script"&&r.name.includes("/_next/"));
            return [Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime||0),scripts.reduce((sum,r)=>sum+r.decodedBodySize,0)];
          })()`);
          assert(stats[0]>0 && stats[1]>0);
          if(i)runs.push(stats);
        }
        console.log("phone",route,"FCP ms, decoded scripts bytes",runs);
        await capture(440,route.endsWith("costing")?"-costing-440":"-dashboard-440");
      }
      await send("Network.setCacheDisabled",{cacheDisabled:false});
      await resize(1440);
      if(process.argv.includes("--measure-only"))return;
    }
    if(ids){
      const {inspect}=await import("./inspect-workspace.mjs");
      await inspect({dir,origin,role,evaluate,resize,send,ids,trace});
      errors.push(...exceptions.values());
      assert.equal(errors.length,0,role+" browser errors "+errors.join(", "));
      return;
    }
    await send("Page.navigate",{url:origin+path});
    for(let i=0;i<80;i++){
      if(await evaluate("document.querySelector('h1') && document.readyState==='complete'"))break;
      await delay(200);
    }
    await delay(650);
    assert.equal(await evaluate("location.pathname"),path);
    await capture(1440,"-desktop");
    if(role!=="buyer" && role!=="floor" && !process.env.THREADLINE_LOOKUP_ONLY){
      const count=await evaluate("Array.from(document.querySelectorAll('aside nav a, aside nav summary')).filter(e=>e.checkVisibility() && !e.matches('details:not([open]) a')).length");
      console.log(role,"visible navigation",count);
      assert.equal(count,9);
      const primary=await evaluate("Array.from(document.querySelectorAll('aside nav > a'),a=>a.getAttribute('href'))");
      assert.deepEqual(primary,["/dashboard","/dashboard/inquiries","/dashboard/merchandising?tab=sample","/dashboard/orders","/dashboard/progress","/dashboard/shipments"]);
      assert.equal(await evaluate("!!document.querySelector('aside a[href=\"/dashboard/billing\"]')"),role==="owner");
      assert(await evaluate("document.body.innerText.includes('priorities') && document.body.innerText.includes('Samples')"));
      assert(await evaluate("!!document.querySelector('.tl-sampling a[href*=sample]') && !!document.querySelector('.tl-output a[href*=progress]')"));
      if(["merchant","senior"].includes(role)){
        assert(await evaluate("document.querySelector('[aria-label=\"Task filters\"] button[aria-pressed=true]').innerText.startsWith('Samples')"));
      }
      if(role==="owner"){
        await evaluate("document.querySelector('[aria-label=\"Task filters\"] button:nth-child(3)').click()");
        await delay(180);
        assert(await evaluate("document.querySelector('[aria-label=\"Task filters\"] button:nth-child(3)').getAttribute('aria-pressed')==='true'"));
        await evaluate("document.querySelector('[aria-label=\"Task filters\"] button').click()");
      }
    }
    const textClick=label=>evaluate(`(()=>{const b=[...document.querySelectorAll("button")].find(b=>b.textContent.includes(${JSON.stringify(label)})); if(b)b.click();return !!b})()`);
    if(!process.env.THREADLINE_LOOKUP_ONLY){
    if(role==="floor"){
      assert(await evaluate("!!document.querySelector('a[href*=blocked]')"));
      await evaluate("document.querySelector('a[href*=blocked]').click()");
      await delay(1300);
      assert(await evaluate("location.search==='?view=blocked' && !document.querySelector('input[name=quantity]')"));
      await send("Page.navigate",{url:origin+path});
      await delay(1300);
    }
    if(role==="buyer"){
      assert(await textClick("All Statuses"));
      await delay(230);
      assert(await textClick("Completed (100%)"));
      await delay(650);
      assert(!(await evaluate("document.body.innerText.includes('OVERDUE')")));
      await capture(1440,"-completed");
      assert(await textClick("Completed (100%)"));
      await delay(240);
      assert(await textClick("All Statuses"));
      await delay(600);
    }
    if(role!=="buyer"&&role!=="floor"){
      const click=label=>evaluate(`(()=>{const button=[...document.querySelectorAll("button")].find(b=>b.textContent.trim().startsWith(${JSON.stringify(label)})); if(button)button.click();return !!button})()`);
      if(["owner","head","md","manager","lead","merchant","senior","assistant"].includes(role)){
        const frames=await evaluate(`new Promise(resolve=>{
          const bars=Array.from(document.querySelectorAll('button[aria-label*=" pieces"]')).map(b=>b.firstElementChild.firstElementChild);
          const values=new Set(), start=performance.now();
          function sample(){values.add(bars.map(b=>Math.round(b.getBoundingClientRect().height)).join(","));
            if(performance.now()-start<650)requestAnimationFrame(sample);else resolve(values.size);}
          sample();
          Array.from(document.querySelectorAll("button")).find(b=>b.textContent==="Shipments").click();
        })`);
        console.log(role,"distinct animation frames",frames);
        assert(frames>1,"Expected an animated chart transition for "+role);
        await delay(100);
        const anim=await evaluate("document.querySelectorAll('button[aria-label*=shipments]').length");
        assert.equal(anim,8);
        await delay(460);
        await evaluate("document.querySelector('button[aria-label*=shipments]').click()");
        await delay(120);
        assert(await click("Reset"));
        assert(await click("View upcoming deadlines"));
        await delay(550);
        assert(await click("Overdue"));
        await delay(150);
        assert(await evaluate(`document.querySelector('[aria-label="Filter deadlines"] button:nth-child(2)')?.getAttribute('aria-pressed')==='true'`));
        if(role==="owner")await capture(1440,"-filtered");
      }
    }
    await send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
    await resize(820);
    await capture(820,"-tablet");
    await resize(390);
    await capture(390,"-mobile");
    if(role==="owner"||role==="buyer"||role==="floor"){
      await evaluate("document.querySelector('main')?.scrollBy(0,650);window.scrollBy(0,650)");
      await capture(390,"-scroll");
    }
    if(role==="owner"){
      await send("Page.navigate",{url:origin+path});
      await delay(2000);
      assert(await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"));
      assert(await textClick("Shipments"));
      await delay(100);
      const heights="Array.from(document.querySelectorAll('button[aria-label*=shipments]'), b=>b.firstElementChild.firstElementChild.getBoundingClientRect().height)";
      const early=await evaluate(heights);
      assert.equal(early.length,8);
      await delay(450);
      assert.deepEqual(await evaluate(heights),early,"Reduced motion should skip bar animation");
      console.log("Reduced motion passed");
    }
    if(role==="owner"){
      await resize(1440);
      const archive='document.querySelector(\'[aria-label="Completed order archive"]\')';
      const until=async(expr,label)=>{for(let i=0;i<120;i++){if(await evaluate(expr))return;await delay(100)}assert.fail(label)};
      const checkArchive=condition=>until("(()=>{const a="+archive+";return a && "+condition+"})()",condition);
      const archiveClick=async label=>{
        assert(await evaluate(`(()=>{const b=[...${archive}.querySelectorAll("button")].find(b=>b.textContent.trim()===${JSON.stringify(label)});if(b)b.click();return !!b})()`));
        await delay(140);
        await checkArchive("a.getAttribute('aria-busy')!=='true'");
      };
      await checkArchive(`a.querySelector('[aria-label="Final dispatch date"] [aria-pressed=true]').textContent==="This month"`);
      await checkArchive('a.querySelectorAll("tbody tr").length<=10');
      await archiveClick("This year");
      await archiveClick("All time");
      await checkArchive('a.querySelectorAll("tbody tr").length===10');
      await archiveClick("Next");
      await checkArchive('a.innerText.includes("Page 2 of 10")');
      await evaluate(archive+".scrollIntoView({block:'start'})");
      await capture(1440,"-archive");
      await evaluate(`(()=>{const i=${archive}.querySelector("input");for(const v of ["TL", "TL-DEMO-001"]){
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,v);
        i.dispatchEvent(new Event("input",{bubbles:true}));
      }})()`);
      await checkArchive('a.querySelectorAll("tbody tr").length===10');
      await delay(470);
      await checkArchive('a.querySelectorAll("tbody tr").length===1 && a.innerText.includes("TL-DEMO-001") && !a.innerText.includes("filtering...")');
      await resize(390);
      await evaluate(archive+".scrollIntoView({block:'start'})");
      await capture(390,"-search");
      await evaluate(archive+".querySelector('[title=\"Clear search\"]').click()");
      await delay(480);
      await checkArchive('a.innerText.includes("Page 1 of 10")');
      console.log("Archive search, debounce, pagination and period controls passed");
      await resize(1440);
      await send("Page.navigate",{url:origin+"/dashboard/merchandising"});
      await delay(650);
      for(let i=0;i<70;i++){
        if(await evaluate('document.body?.innerText.includes("Time & action")'))break;
        await delay(250);
      }
      await delay(800);
      for(const [index,label] of ["Time & action","Samples","Quotations","Materials","Packing"].entries()){
        assert(await evaluate(`(()=>{const b=[...document.querySelectorAll("button")].find(b=>b.querySelector("span")?.textContent===${JSON.stringify(label)});b?.click();return !!b})()`),label);
        await delay(500);
        await capture(1440,"-suite"+index);
        if(index!==2){
          const pages = ["schedules","samples","","BOMs","packing lists"];
          const label = pages[index]+" pages";
          const nav = 'document.querySelector(\'nav[aria-label="'+label+'"]\')';
          await until("!!"+nav,"missing "+label);
          await evaluate(nav+".querySelector('button:last-child').click()");
          await delay(200);
          await until(nav+"?.innerText.includes('Page 2')",label+" advance");
          if(index===4){
            await evaluate(`(()=>{const i=document.querySelector('[aria-label="Search merchandising records"]');
              Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,"TL-DEMO-001");
              i.dispatchEvent(new Event("input",{bubbles:true}))})()`);
            await delay(350);
            await until("document.body.innerText.includes('TL-DEMO-001-PL') && !"+nav,"Packing search");
          }
        }
      }
      console.log("Merchandising tabs checked");
    }
    }
    if(role==="owner"){
      const waitFor=async expression=>{
        for(let n=0;n<160;n++){if(await evaluate(expression))return;await delay(100)}
        throw Error("UI timeout "+expression);
      };
      await send("Page.navigate",{url:origin+"/dashboard"});
      await delay(550);
      await waitFor("location.pathname==='/dashboard' && document.querySelector('h1') && document.readyState==='complete'");
      await delay(850);
      const quick=await evaluate("!!document.querySelector('[aria-label=\"Find an order\"]')");
      const start=Date.now();
      if(!quick){
        await evaluate("document.querySelector('aside a[href=\"/dashboard/orders\"]').click()");
        await waitFor("location.pathname==='/dashboard/orders' && document.querySelector('main input')");
        await delay(200);
      }
      await evaluate(`(()=>{const i=document.querySelector('${quick?'[aria-label="Find an order"]':'main input'}');
        i.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(i,"TL-DEMO-097");
        i.dispatchEvent(new Event("input",{bubbles:true}));})()`);
      const link=quick ? "document.querySelector('[aria-label=\"Find an order\"]').parentElement.querySelector('a[href^=\"/dashboard/orders/\"]')" : "Array.from(document.querySelectorAll('main a')).find(a=>a.innerText.includes('TL-DEMO-097') && a.offsetWidth)";
      await waitFor("!!"+link);
      assert(await evaluate(link+".innerText.includes('TL-DEMO-097')"));
      await evaluate(link+".click()");
      await waitFor("location.pathname.startsWith('/dashboard/orders/') && document.body.innerText.includes('TL-DEMO-097')");
      console.log("PO lookup ms",Date.now()-start,"direct search",quick);
      await capture(1440,quick?"-order-after":"-order-before");
      if(quick){
        await resize(390);
        await capture(390,"-order-phone");
        await waitFor("!!document.querySelector('[data-next-action]')");
        const poId=await evaluate("location.pathname.split('/').pop()");
        assert.match(poId,/^[a-zA-Z0-9-]+$/);
        const href=async prefix=>evaluate(`document.querySelector('main a[href^="${prefix}"]')?.href`);
        const bill=await href("/dashboard/invoices/new?");
        const bom=await href("/dashboard/merchandising?tab=bom");
        const plan=await href("/dashboard/merchandising?tab=ta");
        for(const url of [bill,bom,plan]){
          assert(url?.startsWith(origin+"/dashboard/"));
          assert.equal(new URL(url).searchParams.get("orderId"),poId);
        }
        const go=async (url,condition)=>{
          await send("Page.navigate",{url});
          await delay(600);
          await waitFor("document.readyState==='complete' && ("+condition+")");
          await delay(500);
        };
        await resize(1440);
        await go(bill,"!!document.querySelector('main select')");
        assert(await evaluate(`[...document.querySelectorAll("select")].some(e=>e.value==="${poId}") && [...document.querySelectorAll("input")].some(e=>e.value==="TL-DEMO-097")`),"invoice prefill");
        await go(bom,"document.body.innerText.includes('Calculate Style BOM')");
        assert(await textClick("Calculate Style BOM"));
        await waitFor(`[...document.querySelectorAll('input')].some(i=>i.value==="D097")`);
        await capture(1440,"-material-form");
        await go(plan,"document.body.innerText.includes('Back to Order 360')");
        assert(await evaluate("document.body.innerText.includes('TL-DEMO-097') && !document.body.innerText.includes('TL-DEMO-099')"));
        await capture(1440,"-schedule");
        await go(origin+"/dashboard/orders","!!document.querySelector('main tbody')");
        assert.equal(await evaluate("document.querySelectorAll('main tbody tr').length"),10);
        await capture(1440,"-list");
        await go(origin+"/dashboard/orders/new","!!document.querySelector('main details summary')");
        assert(await evaluate("Array.from(document.querySelectorAll('main details')).some(d=>!d.open && d.textContent.includes('Payment and delivery terms') && !d.querySelector('[required]'))"));
        await capture(1440,"-new");
        await go(origin+"/dashboard/inquiries","!!document.querySelector('input[aria-label=\"Search inquiries\"]')");
        await capture(1440,"-inquiries");
        await go(origin+"/dashboard/shipments?view=RELEASED","document.body.innerText.includes('Quality & dispatch')");
        assert(await evaluate("document.querySelectorAll('[id^=plan-]').length===3"));
        await capture(1440,"-release");
        await go(origin+"/dashboard/progress","document.body.innerText.includes('Select a style')");
        await capture(1440,"-progress");
        await go(origin+"/dashboard/merchandising?tab=sample","Array.from(document.querySelectorAll('main h2')).some(h=>h.textContent==='Sample tracking')");
        assert.equal(await evaluate("Array.from(document.querySelectorAll('main button')).filter(b=>b.innerText.trim()==='Request Sample').length"),1);
        await capture(1440,"-samples");
        await resize(390);
        await evaluate("document.querySelector('[aria-label=\"Open Menu\"]').click()");
        await delay(400);
        await capture(390,"-menu");
        await evaluate("document.querySelector('[aria-label=\"Close menu\"]').click()");
        await resize(1440);
        console.log("Context, bill, materials, schedule, order page size and release filter passed");

      }
    }
    errors.push(...exceptions.values());
    assert.equal(errors.length,0,role+" browser errors");
    console.log("Checked",role,"errors",errors.length);
  }finally{
    const stopped=once(browser,"exit");
    sessionId=undefined;
    if(browser.exitCode===null){
      await send("Browser.close").catch(()=>browser.kill());
      await stopped;
    }
    rmSync(profile,{recursive:true,force:true,maxRetries:4});
  }
}
