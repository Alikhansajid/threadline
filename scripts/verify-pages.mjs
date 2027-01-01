import { spawn } from "node:child_process";
import { once } from "node:events";
import { createHash, randomBytes } from "node:crypto";
import { realpathSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";

// Exercises ordinary sign-in and rendered pages using the disposable cluster only.
export async function verifyPages({ root, db, target, env, build, completed, visual=false, loadTest=false }) {
  assert.match(build, /^verify-[a-zA-Z0-9]+$/);
  const cwd = realpathSync(join(root, ".next", build));
  assert.equal(dirname(cwd), join(root, ".next"));
  assert(!readdirSync(cwd).some(name => name.startsWith(".env")));
  assert.equal(new URL(target).hostname, "127.0.0.1");
  const password = randomBytes(24).toString("hex");
  const roles = completed ? {buyer: []} : {
    manager: ["merchant"], senior: [], floor: [], assistant: [], md: ["merchant","peer"], owner: ["merchant","peer"], head: ["merchant","peer"], lead: ["merchant"],
    merchant: ["merchant"], peer: ["peer"], other: ["other"],
  };
  if(visual) roles.viewer=[];
  const extended=visual && process.argv.includes("--extended");
  const benchmark=extended && process.argv.includes("--lighthouse");
  const sessions={};
  let ids;
  const invites=new Map();
  if(extended){
    roles.newcomer=[];
    await db.user.create({data:{id:"newcomer",email:"newcomer@example.invalid"}});
    for(const account of ["other","viewer"]){
      const code=randomBytes(32).toString("hex");
      invites.set(account,code);
      await db.teamInvite.create({data:{id:"ui-"+account,organizationId:"a",invitedEmail:account+"@example.invalid",invitedByUserId:"owner",role:account==="viewer"?"BUYER":"MARKETING_DEPARTMENT",tokenHash:createHash("sha256").update(code).digest("hex"),expiresAt:new Date(Date.now()+3600000)}});
    }
    await db.inquiry.create({data:{id:"ui-inquiry",organizationId:"a",inquiryNumber:"UI-101",buyerName:"Alder",buyerEmail:"viewer@example.invalid",buyerUserId:"viewer",title:"Fleece hoodie",targetTotalQty:1200,status:"ASSIGNED",assignedUserId:"merchant"}});
    await db.invoiceRecord.create({data:{id:"ui-invoice",organizationId:"a",invoiceNumber:"UI-201",buyerName:"Alder",lineItems:[],subtotal:0,total:0}});
    await db.costingSheet.create({data:{id:"ui-cost",organizationId:"a",sheetNumber:"UI-301",customerName:"Alder",styleDescription:"Fleece hoodie",fabricType:"Cotton",quantity:1200}});
    ids={quote:(await db.quotation.findFirstOrThrow()).id,pack:(await db.packingList.findFirstOrThrow()).id,shared:(await db.orderBuyerAccess.findFirstOrThrow({where:{buyerUserId:"viewer"}})).orderId};
  }
  await db.user.updateMany({where:{id:{in:Object.keys(roles)}},data:{password:await bcrypt.hash(password, 10)}});
  if (!completed) for (const id of ["merchant","peer","other"]) {
    await db.order.update({where:{id},data:{buyerName:"SyntheticBuyer-"+id,poNumber:"SyntheticPO-"+id}});
  }
  const mail=process.argv.includes("--auth-flow") ? await (await import("./verify-auth.mjs")).inbox() : null;
  const app = spawn(process.execPath, [join(root, "node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", "0"], {
    cwd, windowsHide: true, stdio: ["ignore","pipe","ignore"],
    env: {...env, ...mail?.env, DATABASE_URL:target, DIRECT_URL:target, AUTH_SECRET:randomBytes(32).toString("hex"),
      AUTH_TRUST_HOST:"true",NEXT_TELEMETRY_DISABLED:"1"},
  });
  try {
    const origin = await new Promise((resolve,reject) => {
      let output = "";
      const timer = setTimeout(()=>reject(Error("HTTP startup timeout")),45000);
      app.on("exit",()=>{clearTimeout(timer);reject(Error("HTTP server exited"));});
      app.stdout.on("data",chunk=>{
        output += chunk;
        const local = output.match(/http:\/\/127\.0\.0\.1:\d+/);
        if (local && output.includes("Ready")) {clearTimeout(timer);resolve(local[0]);}
      });
    });
    if(mail){
      await (await import("./verify-auth.mjs")).verifyAuth({origin,db,mail,root});
      return;
    }
    const clients=[], reviews=[];
    const focus=extended && process.argv.find(arg=>arg.startsWith("--roles="))?.slice(8).split(",");
    if(focus)assert(focus.every(role=>Object.hasOwn(roles,role)));
    const ownerFirst=extended || process.argv.includes("--timings");
    for (const [role, expected] of Object.entries(roles).sort(([a],[b])=>ownerFirst?Number(b==="owner")-Number(a==="owner"):0)) {
      if(focus && !focus.includes(role))continue;
      if(extended && process.argv.includes("--representative") && !["owner","viewer","floor"].includes(role)) continue;
      if (visual && process.argv.includes("--owner-only") && role !== "owner") continue;
      if(loadTest && !["owner","head","lead","merchant","manager","senior"].includes(role))continue;
      const cookies = new Map();
      async function request(path, body) {
        const resp = await fetch(origin+path, {
          redirect:"manual",signal:AbortSignal.timeout(120000),
          method:body?"POST":"GET",body,
          headers:{cookie:[...cookies.values()].join("; "),"X-Auth-Return-Redirect":"1"},
        });
        for(const cookie of resp.headers.getSetCookie()) {
          const pair = cookie.split(";")[0];
          cookies.set(pair.split("=")[0],pair);
        }
        return resp;
      }
      const {csrfToken} = await (await request("/api/auth/csrf")).json();
      const auth = await request("/api/auth/callback/credentials",new URLSearchParams({
        email:role+"@example.invalid",password,csrfToken,callbackUrl:origin+"/dashboard",
      }));
      assert.equal(auth.status,200,role+" sign-in");
      const session = await (await request("/api/auth/session")).json();
      const upgraded = await db.user.findUnique({where:{id:role},select:{password:true}});
      assert.ok(upgraded.password.startsWith("$argon2id$"),"legacy password upgraded");
      assert.equal(session?.user?.id,role,role+" session");
      const memberships = await request("/api/user/workspaces?limit=1");
      assert.equal(memberships.status, 200, role+" workspace API");
      const listing = await memberships.json();
      assert.ok(listing.workspaces.length <= 1);
      const allowed = await db.orgMembership.findMany({where:{userId:role,deletedAt:null},orderBy:{id:"asc"}});
      assert.deepEqual(listing.workspaces.map(w=>w.organizationId),allowed.slice(0,1).map(m=>m.organizationId));
      if(role==="owner"){
        if(process.argv.includes("--timings")){
          for(const page of ["/dashboard/costing","/dashboard"]){
            const times=[], sizes=[];
            for(let n=0;n<8;n++){
              const start=performance.now();
              const response=await request(page);
              const html=await response.text();
              assert.equal(response.status,200);
              assert(html.includes(page.endsWith("costing")?"Costing Sheets":"Office overview"));
              if(n){times.push(Math.round(performance.now()-start));sizes.push(Buffer.byteLength(html))}
            }
            console.log(page,"warm median ms",times.sort((a,b)=>a-b)[3],"HTML bytes",sizes[3],"range",times[0],times[6]);
          }
          if(visual && process.argv.includes("--timings-only"))continue;
        }
        assert.equal((await request("/api/user/workspaces?limit=51")).status,400);
        assert.equal((await request("/api/factory/inquiries/count")).status,200);
        const landing = await (await request("/")).text();
        assert.ok(landing.includes("Fleece hoodie") && landing.includes("$200 per office"));
      }
      if(loadTest){clients.push({role,request});continue;}
      if(benchmark){
        sessions[role]=[...cookies.values()];
        if(role==="other")sessions.other.push("threadline-invite="+invites.get(role));
        continue;
      }
      if(visual){
        const {review}=await import("./visual-review.mjs");
        if(extended){
          const assigned=await db.order.findFirst({where:{merchandiserUserId:role,poNumber:{startsWith:"TL-DEMO-1"}},select:{id:true}});
          reviews.push(()=>review({origin,role,password,root,ids:{...ids,invite:invites.get(role),order:assigned?.id??expected[0]??"merchant"}}));
        }
        else await review({origin,role,password,root});
        continue;
      }
      const extra = role==="owner" ? ["inquiries","progress","orders/new","orders/merchant","orders/merchant/edit","merchandising","costing","costing/new","invoices","invoices/new","inventory","inventory?tab=yarn","teams?view=setup","orders?page=999","merchandising?tab=sample","merchandising?tab=bom","merchandising?tab=quote","merchandising?tab=packing","settings","settings/notifications","settings/stages","operations","operations/suppliers","teams","ownership","shipments","billing"] :
        ["head","merchant","assistant","lead","other"].includes(role) ? ["inquiries","merchandising","teams","operations","shipments"] : [];
      for (const sub of extra) {
        const page = await request("/dashboard/"+sub);
        const html = await page.text();
        assert.equal(page.status,200,role+" "+sub);
        assert(!html.includes("NEXT_HTTP_ERROR_FALLBACK") && !html.includes('id="__next_error__"'),role+" "+sub+" render");
        if(role!=="other")assert(!html.includes("SyntheticPO-other"),"Cross-office order on "+sub);
        if(role==="other")assert(!html.includes("SyntheticPO-merchant"),"Cross-office order on "+sub);
      }
      if(extra.length) console.log("Additional screens",role,extra.length);
      const paths = completed ? ["/buyer-portal","/buyer-portal/orders/"+completed] : role === "floor" ? ["/production"] : ["/dashboard","/dashboard/orders"];
      if (role === "peer") paths.push("/dashboard/teams?view=shared");
      for (const path of paths) {
        const page = await request(path);
        assert.equal(page.status,200,role+" "+path);
        const html = await page.text();
        assert(!html.includes("NEXT_HTTP_ERROR_FALLBACK") && !html.includes('id="__next_error__"'),role+" render");
        if (completed && path.endsWith(completed)) assert(html.includes("Test buyer"),"Converted buyer order");
        if (role === "floor") assert(html.includes("Work MERCHANT"),"Assigned floor job");
        if (path === "/dashboard/teams?view=shared") {
          assert(html.includes("View only") && html.includes("SyntheticPO-merchant") && !html.includes("SyntheticPO-other"),"Explicit grant");
          continue;
        }
        for (const order of ["merchant","peer","other"]) {
          const shown = html.includes("SyntheticPO-"+order) || html.includes("SyntheticBuyer-"+order);
          if (!expected.includes(order) || path.endsWith("/orders")) {
            assert.equal(shown,expected.includes(order),role+" "+path+" visibility "+order);
          }
        }
      }
      console.log("Authenticated workspace passed for "+role);
    }
    if(benchmark){
      const {demoCosting}=await import("./demo-costing.mjs");
      assert.equal((await demoCosting(db,"a")).count,24);
      assert.equal((await demoCosting(db,"a")).count,0);
      ids.cost=(await db.costingSheet.findFirstOrThrow({where:{organizationId:"a",sheetNumber:"TL-DEMO-COST-116"}})).id;
      ids.order=(await db.order.findFirstOrThrow({where:{organizationId:"a",poNumber:"TL-DEMO-116"}})).id;
      await (await import("./lighthouse.mjs")).audit({origin,root,build,ids,sessions});
      await db.costingSheet.deleteMany({where:{organizationId:"a",sheetNumber:{startsWith:"TL-DEMO-COST-"}}});
    }
    if(extended){
      const errors=[];
      await Promise.all(Array.from({length:3},async()=>{
        while(reviews.length) try{await reviews.shift()()}catch(error){errors.push(error.message)}
      }));
      await db.invoiceRecord.delete({where:{id:"ui-invoice"}});
      await db.user.delete({where:{id:"newcomer"}});
      await db.teamInvite.deleteMany({where:{id:{in:["ui-other","ui-viewer"]}}});
      await db.costingSheet.delete({where:{id:"ui-cost"}});
      await db.inquiry.delete({where:{id:"ui-inquiry"}});
      assert.deepEqual(errors,[]);
    }
    if(loadTest)await (await import("./load-workspace.mjs")).loadWorkspace(clients);
  } finally {
    mail?.close();
    if (app.exitCode === null && app.signalCode === null) {
      const exited = once(app,"exit");
      app.kill();
      await exited;
    }
  }
}
