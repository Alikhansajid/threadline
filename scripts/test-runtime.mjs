// Run with node --conditions=react-server --import tsx scripts/test-runtime.mjs [isolated-loopback-port]
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const load = createRequire(import.meta.url);
const { randomUUID } = load("node:crypto");
const bcrypt = load("bcryptjs");
const { Worker } = load("bullmq");

async function main() {
  const port = Number(process.argv[2]);
  delete process.env.REDIS_URL;
  delete process.env.QUEUE_REDIS_URL;
  delete process.env.THREADLINE_DISTRIBUTED;
  process.env.THREADLINE_NAMESPACE = randomUUID();
  if (process.argv[2]) {
    assert.ok(Number.isInteger(port) && port > 1024 && port < 65536);
    process.env.REDIS_URL = process.env.QUEUE_REDIS_URL = "redis://127.0.0.1:"+port;
    process.env.THREADLINE_DISTRIBUTED = "1";
  }
  const {hashPassword,verifyPassword} = load("../src/lib/password.ts");
  const {cachedCount,allowRequest} = load("../src/lib/runtime-store.ts");
  const password = randomUUID();
  const digest = await hashPassword(password);
  assert.match(digest,/^\$argon2id\$/);
  assert.ok(await verifyPassword(password,digest));
  assert.ok(!await verifyPassword(password+"x",digest));
  assert.ok(await verifyPassword(password,await bcrypt.hash(password, 10)));
  console.log("Argon2id and legacy verification passed");
  const values = await Promise.all(Array.from({length:8},()=>allowRequest("test","synthetic",3)));
  assert.equal(values.filter(Boolean).length,3);
  assert.ok(await allowRequest("test","another",3));
  let loads = 0;
  const loadCount = async () => ++loads;
  assert.equal(await cachedCount(["office1","employee"],loadCount),1);
  assert.equal(await cachedCount(["office1","employee"],loadCount),port ? 1 : 2);
  assert.equal(await cachedCount(["office2","employee"],loadCount),port ? 2 : 3);
  console.log("Rate limits and scoped counts passed",port ? "Redis" : "local");
  if (!port) return;
  const {scheduleUpdate,queueName} = load("../src/lib/notification-jobs.ts");
  const update = {orderId:randomUUID(),kind:"PROGRESS_UPDATE",detail:"Test"};
  await scheduleUpdate(update);
  const worker = new Worker(queueName, async job=>job.data, {connection:{url:process.env.QUEUE_REDIS_URL}});
  const payload = await new Promise((ok,fail)=>{
    worker.once("completed",(_,value)=>ok(value));
    worker.once("error",fail);
    worker.once("failed",(_,error)=>fail(error));
  });
  assert.deepEqual(payload,update);
  await worker.close();
  console.log("Queued synthetic update consumed by isolated worker");
}
setTimeout(()=>{console.error("Runtime check timed out");process.exit(1);},30000).unref();
main().then(()=>process.exit(0),e=>{console.error(e.name,e.message.slice(0,150));process.exit(1);});
