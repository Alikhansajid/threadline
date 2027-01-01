import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdtemp, stat, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";

function run(tool, args, env) {
  return new Promise((ok, fail) => {
    const proc = spawn(tool, args, {env, windowsHide:true, stdio:"ignore", timeout: 3600000});
    proc.on("error", fail);
    proc.on("exit", code => code === 0 ? ok() : fail(new Error(tool + " failed")));
  });
}

export async function backup({database, bucket, client, bin = ""}) {
  const url = new URL(database);
  if (!bucket || !url.hostname || !url.username || url.pathname.length < 2 ||
      !["postgres:", "postgresql:"].includes(url.protocol)) throw new Error("Invalid backup configuration");
  const local = ["127.0.0.1","localhost","[::1]"].includes(url.hostname);
  const env = {PATH:process.env.PATH, SYSTEMROOT:process.env.SYSTEMROOT, HOME:process.env.HOME,
    PGHOST:url.hostname.replace(/^\[|\]$/g,""), PGUSER:decodeURIComponent(url.username),
    PGDATABASE:decodeURIComponent(url.pathname.slice(1)), PGPASSWORD:decodeURIComponent(url.password),
    PGPORT:url.port || "5432", PGCONNECT_TIMEOUT:"10", PGSSLMODE:local ? "prefer" : "verify-full",
    PGSSLROOTCERT:process.env.PGSSLROOTCERT};
  const dir = await mkdtemp(join(tmpdir(),"threadline-backup-"));
  const file = join(dir,"snapshot.dump");
  try {
    await run(join(bin,"pg_dump"), ["-Fc","--no-password","-f",file], env);
    await run(join(bin,"pg_restore"), ["--list",file], env);
    const {size} = await stat(file);
    if (!size || size >= 5 * 1024 ** 3) throw new Error("Snapshot requires multipart storage");
    const target = {Bucket:bucket, Key:"threadline/"+new Date().toISOString().slice(0,10)+"/"+randomUUID()+".dump"};
    await client.send(new PutObjectCommand({...target, Body:createReadStream(file), ContentLength:size,
      ContentType:"application/octet-stream", IfNoneMatch:"*"}), {abortSignal:AbortSignal.timeout(1800000)});
    const uploaded = await client.send(new HeadObjectCommand(target), {abortSignal:AbortSignal.timeout(30000)});
    if (uploaded.ContentLength !== size) throw new Error("Incomplete backup");
  } finally {
    await rm(dir,{recursive:true,force:true});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const client = new S3Client({region:process.env.BACKUP_REGION, endpoint:process.env.BACKUP_ENDPOINT,
    requestChecksumCalculation:"WHEN_REQUIRED"});
  try {
    if (process.env.BACKUP_ENDPOINT && new URL(process.env.BACKUP_ENDPOINT).protocol !== "https:") throw Error();
    await backup({database:process.env.BACKUP_DATABASE_URL, bucket:process.env.BACKUP_BUCKET, client});
    console.log(JSON.stringify({event:"backup.completed",time:new Date().toISOString()}));
  } catch {
    console.error(JSON.stringify({event:"backup.failed",time:new Date().toISOString()}));
    process.exitCode = 1;
  } finally {
    client.destroy();
  }
}
