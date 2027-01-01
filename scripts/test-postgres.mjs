// Starts its own PostgreSQL cluster. Never accepts a project database connection.
import { writeFileSync, unlinkSync, mkdtempSync, readFileSync, realpathSync, rmSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import ts from "typescript";

const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const server = createServer();
await new Promise((ok, fail) => server.once("error",fail).listen(0, "127.0.0.1", ok));
const port = server.address().port;
await new Promise(ok => server.close(ok));
const dir = mkdtempSync(join(root, ".pg-check-"));
const data = join(dir,"cluster");
const password = randomBytes(32).toString("hex");
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) =>
  /^(path|systemroot|comspec|temp|tmp|userprofile|pathext|windir|appdata|localappdata)$/i.test(k)));
const config = { host: "127.0.0.1", port, database: "postgres", user: "threadline_test", password, ssl: false, connectionTimeoutMillis: 6000 };
function run(program, args, input) {
  const result = spawnSync(program, args, { env, input, stdio: program === "pg_ctl" ? "ignore" : "pipe", encoding: "utf8", windowsHide: true, timeout: 90000 });
  if (result.status !== 0) throw Error(program+" failed "+(result.error?.code ?? result.status)+" "+
    (result.stderr ?? "").replaceAll(password,"[redacted]").slice(-340));
}
function moduleFrom(file, imports = {}) {
  const source = readFileSync(resolve(root, "src/lib",file+".ts"),"utf8");
  const {outputText} = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const exports = {};
  new Function("exports","require",outputText)(exports, key => {
    if (!Object.hasOwn(imports,key)) throw Error("Unexpected dependency "+key);
    return imports[key];
  });
  return exports;
}
const pool = new pg.Pool(config);
const db = new PrismaClient({ adapter: new PrismaPg(pool) });
try {
  const pw = join(dir,"pw");
  writeFileSync(pw,password+"\n",{mode:0o600});
  run("initdb", ["-D", data, "--username=threadline_test", "--encoding=UTF8", "--locale=C", "--auth=scram-sha-256", "--pwfile="+pw]);
  unlinkSync(pw);
  run("pg_ctl", ["-D",data,"-l",join(dir,"postgres.log"),"-o","-h 127.0.0.1 -p "+port,"-w","start"]);
  const identity = await pool.query("SHOW data_directory");
  assert.equal(realpathSync(identity.rows[0].data_directory),realpathSync(data));
  // Both connection variables are generated for this disposable loopback instance.
  // The child process receives no project environment variables from its parent.
  const target = "postgresql://threadline_test:"+password+"@127.0.0.1:"+port+"/postgres";
  const deploy = () => {
    const r = spawnSync(process.execPath, [join(root,"node_modules/prisma/build/index.js"),"migrate","deploy"],{
      cwd:root,windowsHide:true,env:{...env,DIRECT_URL:target,DATABASE_URL:target,PRISMA_HIDE_UPDATE_MESSAGE:"1"},
      timeout:90000,encoding:"utf8",
    });
    if(r.status!==0) throw Error("Temporary deploy failed "+(r.stderr?.match(/P[0-9]{4}|EPERM|EACCES/g) ?? []).join(","));
  };
  deploy();
  deploy();
  const ledger=await pool.query("SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL");
  assert.deepEqual(ledger.rows.map(r=>r.migration_name).sort(),["0_threadline","20261226090000_invite_roles","20261226110000_billing_periods"]);
  console.log("Prisma deploy and repeat deploy passed with baseline, invitation roles and billing periods");
  const count = await pool.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'");
  assert.equal(count.rows[0].n,63);
  console.log("Created 63 tables on isolated PostgreSQL");
  // Reconstruct the 52-table pre-upgrade shape from trusted repo SQL, never from remote SQL.
  const migrations = ["20261224190000_office_teams","20261225090000_operations","20261225100000_shipments",
    "20261225110000_inquiry_teams","20261225120000_commercial_ownership"];
  const upgrade = [...migrations.map(n=>readFileSync(join(root,"prisma/migrations",n,"migration.sql"),"utf8")),
    readFileSync(join(root,"prisma/upgrades/packing-columns.sql"),"utf8")].join("\n");
  const statements = sql=>sql.replace(/^--.*$/gm,"").split(";").map(s=>s.trim()).filter(Boolean);
  const signature = sql=>sql.replace(/\s+/g," ").split(" (")[0];
  const additions = new Set(statements(upgrade).filter(s=>!s.startsWith("ALTER TYPE") && !s.includes("ALTER COLUMN")).map(signature));
  const prior = statements(readFileSync(join(root,"prisma/release-migrations/0_threadline/migration.sql"),"utf8"))
    .filter(s=>!additions.has(signature(s)) && !["BEGIN","COMMIT"].includes(s))
    .map(s=>s.startsWith('CREATE TYPE "RequisitionStatus"') ? s.replace("'APPROVED', ","") : s)
    .join(";\n").replace('"packingDate" TIMESTAMP(3) NOT NULL','"packingDate" TIMESTAMP(3)')
    .replace(/"cartonNumber(Start|End)" INTEGER,/g,'"cartonNumber$1" INTEGER NOT NULL,');
  const cx = await pool.connect();
  try {
    await cx.query("CREATE SCHEMA rehearsal; SET search_path = rehearsal;");
    await cx.query(prior);
    const size = async ()=>(await cx.query("SELECT count(*)::int n FROM pg_tables WHERE schemaname='rehearsal'")).rows[0].n;
    assert.equal(await size(),52);
    await cx.query('INSERT INTO "Organization" ("id","name","updatedAt") VALUES ($1,$2,now())',["old","Original"]);
    await cx.query('INSERT INTO "PackingList" ("id","organizationId","packingListNumber","updatedAt","packingDate") VALUES ($1,$2,$3,now(),NULL)',["oldpack","old","OLD1"]);
    await cx.query("BEGIN");
    await assert.rejects(cx.query(upgrade),e=>e.code==="23502");
    await cx.query("ROLLBACK");
    assert.equal(await size(),52);
    await cx.query('UPDATE "PackingList" SET "packingDate"=now()');
    await cx.query("BEGIN");
    await cx.query(upgrade);
    assert.equal(await size(),63);
    assert.equal((await cx.query('SELECT "packingListNumber" FROM "PackingList"')).rows[0].packingListNumber,"OLD1");
    await cx.query("COMMIT");
    console.log("52-table upgrade, rollback on null packing date, and existing synthetic record preservation passed");
  } finally {
    await cx.query("ROLLBACK; RESET search_path");
    cx.release();
  }
  const team = moduleFrom("team-access");
  const scopes = moduleFrom("order-scope", {"./team-access": team});
  const { commercialScope } = moduleFrom("commercial-scope", {
    "@/lib/auth-helpers": {}, "@/lib/order-scope": scopes, "@/lib/team-access": team, "@/lib/prisma": { prisma: db },
  });
  const { staffAuthority } = moduleFrom("team-store", { react: { cache: fn=>fn }, "@/lib/prisma": { prisma: db } });
  for (const id of ["a","b"]) await db.organization.create({data:{ id, name:id, subscription:{ create:{status:"ACTIVE"} } }});
  for (const id of ["owner","head","md","assistant","manager","senior","lead","merchant","peer","floor","other"]) {
    const organizationId = id === "other" ? "b" : "a";
    const role = id === "owner" ? "OWNER" : id === "floor" ? "PRODUCTION_DEPARTMENT" : "MARKETING_DEPARTMENT";
    await db.user.create({data:{id,email:id+"@example.invalid"}});
    await db.orgMembership.create({data:{organizationId,userId:id,role}});
  }
  const office = { organizationId:"a" };
  await db.officePosition.create({data:{...office,userId:"head",title:"MARKETING_HEAD"}});
  await db.officePosition.create({data:{...office,userId:"md",title:"MANAGING_DIRECTOR"}});
  await db.officePosition.create({data:{...office,userId:"assistant",title:"ASSISTANT"}});
  for (const [userId,title] of [["manager","MERCHANDISING_MANAGER"],["senior","SENIOR_MERCHANDISER"],["merchant","MERCHANDISER"]]) {
    await db.officePosition.create({data:{...office,userId,title}});
  }
  await db.officeTeam.create({data:{...office,id:"t",name:"Knits"}});
  await db.teamSeat.createMany({data:["lead","merchant","manager","senior"].map(userId=>({...office,teamId:"t",userId,leads:userId==="lead" || userId==="manager"}))});
  for (const user of ["merchant","peer","other"]) {
    const organizationId = user === "other" ? "b" : "a";
    await db.order.create({ data:{organizationId,id:user,buyerName:"Demo",deadline:new Date(),merchandiserUserId:user}});
  }
  const order = { ...office, orderId:"merchant" };
  await db.teamAllocation.create({data:{...order,teamId:"t"}});
  await db.floorAssignment.create({data:{...order,userId:"floor"}});
  const context = async id => ({ ...await staffAuthority(db,"a",id),organization:{id:"a"},teamsEnabled:true,ownershipEnabled:true });
  const visible = async ctx => (await db.order.findMany({where:scopes.orderScope(ctx),orderBy:{id:"asc"}})).map(o=>o.id);
  for(const id of ["owner","head","md"]) assert.deepEqual(await visible(await context(id)),["merchant","peer"]);
  for(const id of ["merchant","lead"]) assert.deepEqual(await visible(await context(id)),["merchant"]);
  assert.deepEqual(await visible({organization:{id:"a"},role:"PRODUCTION_DEPARTMENT",userId:"floor"}),["merchant"]);
  const loadTest=process.argv[2]==="--load";
  if (loadTest || process.argv[2] === "--visual") {
    const {demoYear}=await import("./demo-year.mjs");
    await db.user.create({data:{id:"viewer",email:"viewer@example.invalid",buyerProfile:{create:{email:"viewer@example.invalid",companyName:"Alder Outfitters"}}}});
    await demoYear(db,{organizationId:"a",owner:"owner",merchants:["merchant","manager","senior","assistant"],review:true});
    const {verifyPages}=await import("./verify-pages.mjs");
    const {demoMerchandising}=await import("./demo-merchandising.mjs");
    await demoMerchandising(db,"a");
    if(loadTest) {
      for(let batch=1;batch<20;batch++)await demoYear(db,{organizationId:"a",owner:"owner",merchants:["merchant","manager","senior","assistant"],review:true,batch});
      await db.inquiry.createMany({data:Array.from({length:1200},(_,i)=>({
        organizationId:"a",inquiryNumber:"LOAD-"+i,buyerName:["Alder","Pine","Fieldwork"][i%3],
        buyerEmail:"viewer@example.invalid",buyerUserId:"viewer",title:["Fleece hoodie","Polo","Tee","Denim shirt"][i%4],
        targetTotalQty:500+i*10,createdAt:new Date(Date.now()-i*24000000),status:["SUBMITTED","ASSIGNED","IN_PROGRESS","ACCEPTED","CLOSED"][i%5],
        assignedUserId:[null,"merchant","senior","manager"][i%4],
      }))});
      console.log("Load fixture",await db.order.count(),await db.inquiry.count(),await db.dispatch.count());
    }
    await verifyPages({root,db,target,env,build:process.argv[3],visual:!loadTest,loadTest});
  }
  if(!loadTest){
  const grant={...order,issuerId:"owner",recipientId:"peer",startsAt:new Date(),kind:"VIEW"};
  await db.workGrant.create({data:grant});
  assert.deepEqual(await visible(await context("peer")),["peer"]);
  if (process.argv[2] === "--http") {
    const { verifyPages } = await import("./verify-pages.mjs");
    await verifyPages({root, db, target, env, build: process.argv[3]});
  }
  console.log("Office, head, team, employee, floor and view-only scope checks passed");
  await db.invoiceRecord.create({data:{...office,id:"inv",invoiceNumber:"A1",lineItems:[],buyerName:"Demo",subtotal:0,total:0,
    ...scopes.recordOwner(await context("merchant"),true)}});
  const invoices = async id=>db.invoiceRecord.count({where:(await commercialScope(await context(id))).invoice});
  assert.equal(await invoices("merchant"),1);
  assert.equal(await invoices("peer"),0);
  const race = await Promise.all(["peer","lead"].map(userId=>db.commercialOwner.updateMany({
    where:{...office,userId:"merchant",invoiceRecordId:"inv"},data:{userId},
  })));
  assert.equal(race[0].count+race[1].count,1);
  assert.equal(await invoices("merchant"),0);
  assert.equal(await invoices("owner"),1);
  console.log("Standalone visibility and competing transfers passed");
  const reject = async (sql, code) => assert.rejects(pool.query(sql),e=>e.code===code);
  await reject('UPDATE "CommercialOwner" SET "userId"=\'other\'', "23503");
  await reject('UPDATE "CommercialOwner" SET "invoiceRecordId"=NULL', "23514");
  await reject('UPDATE "WorkGrant" SET "kind"=\'COVER\'', "23514");
  await reject('UPDATE "WorkGrant" SET "endsAt"="startsAt"', "23514");
  await db.packingList.create({data:{...order,id:"pack",packingListNumber:"P1"}});
  await db.shipmentPlan.create({data:{...order,inspectorId:"lead",coordinatorId:"merchant",packingListId:"pack"}});
  const dispatch = {...order,pieces:8,reference:"ref",shippedOn:new Date(),recordedBy:"merchant"};
  await db.dispatch.create({data:dispatch});
  await reject('UPDATE "Dispatch" SET "pieces"=0',"23514");
  await assert.rejects(db.dispatch.create({data:dispatch}),e=>e.code==="P2002");
  await db.orgMembership.updateMany({where:{...office,userId:"peer"},data:{deletedAt:new Date()}});
  assert.equal(await staffAuthority(db,"a","peer"),null);
  console.log("All four SQL checks, composite office keys, duplicate dispatch and membership removal passed");
  const completed = await (await import("./test-workflow.mjs")).workflow(db);
  if (process.argv[2] === "--http") {
    const { verifyPages } = await import("./verify-pages.mjs");
    await verifyPages({root,db,target,env,build:process.argv[3],completed});
  }
  const archive = join(dir,"synthetic.dump");
  const local = ["-h","127.0.0.1","-p",String(port),"-U",config.user,"-w"];
  env.PGPASSWORD = password;
  // Exercise the actual scheduled dump command and restore its payload without external storage.
  const { backup } = await import("./backup.mjs");
  const { pipeline } = await import("node:stream/promises");
  const { createWriteStream, statSync } = await import("node:fs");
  await backup({ database: target, bucket: "synthetic", client: {
    async send({ input }) {
      assert.equal(input.Bucket,"synthetic");
      if (input.Body) return pipeline(input.Body,createWriteStream(archive));
      return { ContentLength: statSync(archive).size };
    },
  }});
  console.log("Scheduled backup payload verified with local storage fixture");
  await pool.query("CREATE DATABASE restore_check");
  run("pg_restore",[...local,"--exit-on-error","-d","restore_check",archive]);
  delete env.PGPASSWORD;
  const restored = new pg.Client({...config,database:"restore_check"});
  await restored.connect();
  try {
    const result = await restored.query('SELECT SUM(pieces)::int AS total FROM "Dispatch" WHERE "orderId" = $1',[completed]);
    assert.equal(result.rows[0].total,100);
    assert.equal((await restored.query("SELECT * FROM _prisma_migrations WHERE finished_at IS NOT NULL")).rowCount,3);
    console.log("Synthetic backup restored with dispatch total and migration ledger");
  } finally { await restored.end(); }
  }
} catch (e) {
  console.error(String(e.message).replaceAll(password,"[redacted]").slice(-700));
  process.exitCode = 1;
} finally {
  await db.$disconnect();
  await pool.end();
  if (existsSync(join(data,"postmaster.pid"))) run("pg_ctl",["-D",data,"-m","fast","-w","stop"]);
  if (dirname(realpathSync(dir)) !== root || !dir.startsWith(join(root,".pg-check-")) || existsSync(join(data,"postmaster.pid"))) throw Error("Unsafe test directory");
  rmSync(dir,{recursive:true,force:true,maxRetries:3});
}
