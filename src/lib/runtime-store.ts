import "server-only";
import { createHash } from "node:crypto";
import { Redis } from "ioredis";
import { log } from "./observability";

let client: Redis | undefined;
let failures = 0;
let retryAt = 0;
const prefix = "threadline:" + (process.env.THREADLINE_NAMESPACE || "default") + ":";

export function opaqueKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

// Cache misses never bypass the database's authorization predicates.
async function run<T>(work: (redis: Redis) => Promise<T>) {
  const url = process.env.REDIS_URL;
  if (!url || Date.now() < retryAt) return;
  try {
    if (!client || client.status === "end") {
      client = new Redis(url, { keyPrefix: prefix, connectTimeout: 900, commandTimeout: 1200,
        maxRetriesPerRequest: 0, retryStrategy: () => null });
      client.on("error", () => {});
    }
    const result = await work(client);
    failures = 0;
    return result;
  } catch {
    if (++failures >= 3) {
      retryAt = Date.now() + 15000;
      failures = 0;
      log("redis.circuit_open", "warn");
    }
  }
}

export async function cachedCount(scope: unknown, load: () => Promise<number>) {
  const key = "submitted:" + opaqueKey(JSON.stringify(scope));
  const hit = await run(r => r.get(key));
  if (hit && /^\d+$/.test(hit)) { log("inquiry_count.hit"); return Number(hit); }
  const start = Date.now();
  const count = await load();
  log("inquiry_count.loaded", "info", Date.now() - start);
  await run(r => r.set(key, count, "EX", 12));
  return count;
}

const local = new Map<string,{count:number; until:number}>();
export async function allowRequest(action: string, identity: string, limit: number, seconds = 60) {
  const key = "limit:" + action + ":" + opaqueKey(identity);
  const count = await run(r => r.eval(
    "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n",
    1, key, seconds));
  if (typeof count === "number") return count <= limit;
  if (process.env.THREADLINE_DISTRIBUTED === "1") return false;
  const now = Date.now();
  const entry = local.get(key);
  if (entry && entry.until > now) return ++entry.count <= limit;
  if (local.size >= 10000) {
    for (const [k,v] of local) if (v.until <= now) local.delete(k);
    if (local.size >= 10000) return false;
  }
  local.set(key, {count:1, until:now + seconds * 1000});
  return true;
}
