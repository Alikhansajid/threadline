import {createServer} from "node:http";
import {randomBytes} from "node:crypto";
import {createRequire} from "node:module";
import {join} from "node:path";
import {once} from "node:events";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {PrismaAdapter} from "@auth/prisma-adapter";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import {z} from "zod";

async function verifyGoogle(db,root,env){
  // Capture the app configuration without opening an external OAuth session.
  function load(file,imports){
    const {outputText}=ts.transpileModule(readFileSync(join(root,"src",file+".ts"),"utf8"),{
      compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
    });
    const exports={};
    new Function("exports","require","process",outputText)(exports,key=>{
      assert(Object.hasOwn(imports,key));
      return imports[key];
    },{env});
    return exports;
  }
  const google=load("lib/google-auth",{"server-only":{},zod:{z}});
  let config;
  load("auth",{
    "next-auth":options=>{config=options;return {}},
    "next-auth/providers/google":Google,"next-auth/providers/credentials":Credentials,
    "@auth/prisma-adapter":{PrismaAdapter},"@/lib/google-auth":google,"@/lib/prisma":{prisma:db},
    "@/lib/password":{},"@/lib/runtime-store":{},zod:{z},
  });
  const provider=config.providers[0].options;
  assert(!provider.allowDangerousEmailAccountLinking);
  const profile={sub:"test-google",email:"SAM@Example.invalid",email_verified:true,given_name:"Sam",
    family_name:"Green",picture:"https://example.invalid/photo"};
  assert.throws(()=>provider.profile({...profile,email_verified:false}));
  assert.throws(()=>provider.profile({...profile,sub:""}));
  const mapped=provider.profile(profile);
  const account={provider:"google",providerAccountId:mapped.id,type:"oidc"};
  const login=user=>config.callbacks.signIn({user,account,profile});
  assert(await login(mapped));
  const created=await config.adapter.createUser({...mapped,emailVerified:null});
  await config.adapter.linkAccount({...account,userId:created.id});
  const user=await config.adapter.getUserByAccount({provider:"google",providerAccountId:profile.sub});
  assert(user.emailVerified&&user.email==="sam@example.invalid"&&user.firstName==="Sam"&&user.lastName==="Green");
  assert.equal(user.imageUrl,profile.picture);
  assert(await login(user));
  await db.user.update({where:{id:user.id},data:{deletedAt:new Date()}});
  assert.equal(await login(user),false);
  console.log("Synthetic Google profile, Prisma creation, repeat login and deleted account checks passed");
}

// The synthetic Next process sends through the real Resend SDK to loopback only.
export async function inbox(){
  const messages=[];
  const server=createServer(async(req,res)=>{
    let body="";
    for await(const part of req)body+=part;
    if(req.url!=="/emails"||req.method!=="POST"){res.writeHead(404).end();return}
    const {html,to}=JSON.parse(body);
    if(!String(to).endsWith("@example.invalid")){res.writeHead(400).end();return}
    if(String(to)==="reject@example.invalid"){
      res.writeHead(422,{"Content-Type":"application/json"}).end(JSON.stringify({message:"Rejected"}));
      return;
    }
    messages.push(html);
    res.setHeader("Content-Type","application/json");
    res.end(JSON.stringify({id:"test-mail"}));
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  return {messages,close:()=>server.close(),env:{RESEND_API_KEY:"test-only",RESEND_BASE_URL:"http://127.0.0.1:"+server.address().port,
    GOOGLE_CLIENT_ID:"test-only",GOOGLE_CLIENT_SECRET:"test-only"}};
}

export async function verifyAuth({origin,db,mail,root}){
  assert.equal(new URL(origin).hostname,"127.0.0.1");
  await verifyGoogle(db,root,mail.env);
  const pup=createRequire(join(root,".next/lh-tools/package.json"))("puppeteer-core");
  const browser=await pup.launch({executablePath:"C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless:true,args:["--disable-extensions","--disable-background-networking"]});
  let stage="signup";
  try{
    for (const path of ["/sign-in","/sign-up"]) {
      stage="Google authorization from "+path;
      const check=await browser.newPage();
      await check.setRequestInterception(true);
      check.on("request",request=>{
        if(new URL(request.url()).origin===origin)void request.continue();
        else void request.abort();
      });
      await check.goto(origin+path,{waitUntil:"networkidle0"});
      const [outbound]=await Promise.all([
        check.waitForRequest(req=>new URL(req.url()).origin==="https://accounts.google.com",{timeout:12000}),
        check.click('[aria-label="Continue with Google"]'),
      ]);
      const url=new URL(outbound.url());
      assert.equal(url.pathname,"/o/oauth2/v2/auth");
      assert.equal(url.searchParams.get("client_id"),"test-only");
      assert.equal(url.searchParams.get("redirect_uri"),origin+"/api/auth/callback/google");
      assert.equal(url.searchParams.get("code_challenge_method"),"S256");
      assert(!url.searchParams.has("client_secret"));
      assert((await browser.cookies()).some(c=>c.name.endsWith("authjs.pkce.code_verifier") && c.httpOnly));
      await check.close();
    }
    console.log("Both Google buttons initiated PKCE with the expected callback and cookie");
    stage="signup";
    const page=await browser.newPage();
    page.setDefaultTimeout(18000);
    const visit=async path=>{await page.goto(origin+path,{waitUntil:"networkidle0"})};
    const submit=()=>page.click('form button[type="submit"]');
    const email="signup@example.invalid",password="Aa1"+randomBytes(12).toString("hex");
    const code=()=>mail.messages.at(-1)?.match(/<strong>(\d{8})<\/strong>/)?.[1];
    const count=()=>db.user.count({where:{email}});
    const waitMail=async n=>{
      for(let i=0;i<100&&mail.messages.length<n;i++)await delay(120);
      assert.equal(mail.messages.length,n);
    };
    await visit("/sign-up");
    assert(await page.$('[aria-label="Continue with Google"]'));
    for(const [id,value] of Object.entries({"given-name":"Sam","family-name":"Tester",email:"reject@example.invalid","new-password":password,"confirm-password":password})){
      await page.type("#"+id,value);
    }
    stage="failed delivery";
    await submit();
    await page.waitForFunction(()=>document.body.textContent.includes("couldn't send"));
    assert.equal(await db.user.count({where:{email:"reject@example.invalid"}}),0);
    assert.equal(await db.verificationToken.count({where:{identifier:"signup:reject@example.invalid"}}),0);
    await page.click("#email",{clickCount:3});
    await page.keyboard.press("Backspace");
    await page.type("#email",email);
    stage="signup delivery";
    await submit();
    await waitMail(1);
    await page.waitForSelector("#signup-code");
    assert.equal(await count(),0);
    const previous=code();
    assert(previous);
    stage="resend";
    await page.evaluate(()=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent==="Resend code").click());
    await waitMail(2);
    await page.waitForSelector('form button[type="submit"]:enabled');
    assert(code()&&code()!==previous);
    stage="reject old code";
    await page.type("#signup-code",previous);
    await submit();
    await page.waitForFunction(()=>document.body.textContent.includes("incorrect or expired"));
    assert.equal(await count(),0);
    stage="expire code";
    const where={identifier:"signup:"+email};
    await db.verificationToken.updateMany({where,data:{expires:new Date(0)}});
    await page.click("#signup-code",{clickCount:3});
    await page.keyboard.press("Backspace");
    await page.type("#signup-code",code());
    await Promise.all([page.waitForResponse(r=>r.request().method()==="POST"),submit()]);
    await page.waitForFunction(()=>document.body.textContent.includes("incorrect or expired"));
    assert.equal(await count(),0);
    stage="verified signup";
    await page.evaluate(()=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent==="Resend code").click());
    await waitMail(3);
    await page.waitForSelector('form button[type="submit"]:enabled');
    await page.type("#signup-code",code());
    await submit();
    await page.waitForFunction(()=>location.pathname==="/onboarding");
    const user=await db.user.findUniqueOrThrow({where:{email}});
    assert(user.emailVerified&&user.password.startsWith("$argon2id$"));
    assert.equal(await db.verificationToken.count({where}),0);
    console.log("Signup, resend, stale and expired codes, single use, verified login and onboarding passed");
    stage="sign out";
    await page.waitForFunction(()=>Array.from(document.querySelectorAll("button")).some(b=>b.textContent.trim()==="Sign Out"));
    await page.evaluate(()=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent.trim()==="Sign Out").click());
    await page.waitForFunction(()=>location.pathname==="/sign-in");
    assert(!await page.evaluate(async()=>Boolean((await (await fetch("/api/auth/session")).json())?.user)));
    stage="password recovery";
    await visit("/forgot-password");
    await page.type("#recover-email",email);
    await submit();
    await waitMail(4);
    const token=mail.messages.at(-1).match(/token=([a-f0-9]{64})/)?.[1];
    assert(token);
    const reset="/reset-password?token="+token;
    await visit(reset);
    for(const id of ["#reset-new","#reset-confirm"])await page.type(id,password+"B");
    await submit();
    await page.waitForFunction(()=>location.pathname==="/sign-in");
    stage="password reset replay";
    await visit(reset);
    for(const id of ["#reset-new","#reset-confirm"])await page.type(id,password);
    await submit();
    await page.waitForFunction(()=>document.body.textContent.includes("invalid or has expired"));
    stage="password login";
    await visit("/sign-in");
    await page.type("#email",email);
    await page.type("#current-password",password);
    await submit();
    await page.waitForFunction(()=>document.body.textContent.includes("Invalid email or password"));
    await page.type("#current-password","B");
    await submit();
    await page.waitForFunction(()=>location.pathname==="/onboarding");
    console.log("Password reset, replay rejection, old password rejection and new login passed");
  }catch(e){throw Error("Synthetic authentication failed at "+stage+" ("+e.name+")")}
  finally{await browser.close()}
}
