import {readdirSync,appendFileSync} from "node:fs";
import {join} from "node:path";
import {createRequire} from "node:module";
import assert from "node:assert/strict";

// Install lighthouse@12.8.2 under .next/lh-tools. Called only by the disposable Postgres harness.
export async function audit({origin,root,build,ids,sessions}){
  assert.equal(new URL(origin).hostname,"127.0.0.1");
  const tools=createRequire(join(root,".next/lh-tools/package.json"));
  const {default:lighthouse}=await import("../.next/lh-tools/node_modules/lighthouse/core/index.js");
  const {default:desktop}=await import("../.next/lh-tools/node_modules/lighthouse/core/config/desktop-config.js");
  const pup=tools("puppeteer-core");
  const browser=await pup.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless:true,defaultViewport:null,args:["--disable-extensions","--disable-sync","--disable-background-networking"]});
  try{
    const routes=readdirSync(join(root,".next",build,"src/app"),{recursive:true}).map(x=>x.replaceAll("\\","/"))
      .filter(x=>x.endsWith("page.tsx")).map(x=>"/"+x.replace(/\/?page\.tsx$/,""));
    const first=["/dashboard/costing","/dashboard","/","/dashboard/invoices/new","/dashboard/merchandising","/dashboard/orders","/dashboard/costing/[id]"];
    const selected=process.argv.find(x=>x.startsWith("--pages="))?.slice(8).split(",");
    const file=join(root,".next",build,"scores.jsonl");
    console.log("Lighthouse",await browser.version(),routes.length,"routes",file);
    for(const path of new Set([...first,...routes])){
      if(selected&&!selected.includes(path))continue;
      const role=path==="/dashboard/buyer-mode"?"viewer":path.startsWith("/dashboard")?"owner":path.startsWith("/buyer")?"viewer":
        path==="/production"?"floor":path==="/onboarding"?"newcomer":path.startsWith("/invite")?"other":"guest";
      const id=path.startsWith("/buyer-portal/orders")?ids.shared:path.includes("/inquiries/")?"ui-inquiry":path.includes("/invoices/")?"ui-invoice":
        path.includes("/costing/")?ids.cost:path.includes("/quotations/")?ids.quote:path.includes("/packing/")?ids.pack:ids.order;
      const url=origin+path.replace("[id]",id)+(path==="/reset-password"?"?token=fixture":"");
      const cookies=(sessions[role]??[]).filter(pair=>/^(?:(?:__Secure-)?authjs\.session-token(?:\.\d+)?|threadline-invite)=.+/.test(pair))
        .map(pair=>({name:pair.split("=")[0],value:pair.slice(pair.indexOf("=")+1),url:origin+"/",secure:true,path:"/",httpOnly:true}));
      assert(role==="guest"||cookies.length);
      for(const mode of ["mobile","desktop"]){
        if(process.argv.includes("--mobile")&&mode!=="mobile")continue;
        const page=await browser.newPage();
        try{
          const cdp=await page.createCDPSession();
          await cdp.send("Network.clearBrowserCookies");
          await cdp.send("Network.clearBrowserCache");
          if(cookies.length)await page.setCookie(...cookies);
          const {lhr}=await lighthouse(url,{onlyCategories:["performance"],logLevel:"silent",output:"json",disableFullPageScreenshot:true},mode==="desktop"?desktop:undefined,page);
          const a=lhr.audits,metric=k=>Math.round(a[k]?.numericValue??NaN);
          const dest=new URL(lhr.finalDisplayedUrl||lhr.finalUrl).pathname;
          const redirect=dest!==new URL(url).pathname;
          const body=await page.evaluate(()=>document.body.innerText);
          const valid=!redirect&&!lhr.runtimeError&&a["http-status-code"]?.score!==0&&lhr.categories.performance.score!=null&&
            body.trim().length>0&&!/Application error:|This page could not be found|Something went wrong/i.test(body);
          const result={path,mode,score:valid?Math.round(100*lhr.categories.performance.score):null,
            redirect:redirect&&routes.includes(dest)?dest:undefined,error:lhr.runtimeError?.code,
            fcp:metric("first-contentful-paint"),lcp:metric("largest-contentful-paint"),tbt:metric("total-blocking-time"),
            cls:a["cumulative-layout-shift"]?.numericValue,si:metric("speed-index"),bytes:metric("total-byte-weight"),
            js:a["resource-summary"]?.details?.items?.find(i=>i.resourceType==="script")?.transferSize,
            slow:a["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node?.selector,
            unused:a["unused-javascript"]?.details?.overallSavingsBytes};
          appendFileSync(file,JSON.stringify(result)+"\n");
          console.log(mode,path,result.score??result.redirect??result.error??"invalid",result.lcp,result.tbt);
          if(valid&&mode==="desktop"&&process.argv.includes("--check-pdfs")&&
            (path.endsWith("/print")||path.endsWith("/invoices/new")||path.includes("/invoices/[id]"))){
            await checkPdf(page,path);
          }
        }catch(e){
          console.log("audit failed",mode,path,e.name,e.code||"",e.message.replace(/https?:\S+/g,"URL").slice(0,120));
          throw e;
        }finally{await page.close()}
      }
    }
  }finally{await browser.close()}
}

async function checkPdf(page,path){
  // Intercept the synthetic download in memory and check the actual renderer output.
  await page.evaluate(()=>{
    const original=URL.createObjectURL;
    URL.createObjectURL=blob=>{
      if(blob.type==="application/pdf")blob.slice(0,5).text().then(header=>{window.pdfReady=header==="%PDF-"&&blob.size>1000});
      return original(blob);
    };
    document.addEventListener("click",event=>{
      if(event.target.closest("a[download]"))event.preventDefault();
    },true);
    const button=Array.from(document.querySelectorAll("button")).find(b=>b.innerText.trim()==="Download PDF");
    if(!button)throw Error("Missing PDF button");
    button.click();
  });
  if(path.includes("/packing/")){
    await page.waitForSelector("form button[type=submit]");
    await page.evaluate(()=>{
      const form=document.querySelector("form");
      if(!form.querySelector('input[name="saveTarget"][value="device"]:checked'))throw Error("Check download destination");
      form.requestSubmit();
    });
  }
  await page.waitForFunction(()=>window.pdfReady,{timeout:45000});
  console.log("Verified PDF",path);
}
