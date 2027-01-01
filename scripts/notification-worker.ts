import { Worker } from "bullmq";
import { deliverBuyerUpdate } from "../src/lib/deliver-update";
import { queueName, type Update } from "../src/lib/notification-jobs";
import { log } from "../src/lib/observability";
import { prisma } from "../src/lib/prisma";

const url = process.env.QUEUE_REDIS_URL;
if (!url || !process.env.RESEND_API_KEY || !process.env.DATABASE_URL || !process.env.NEXT_PUBLIC_APP_URL) {
  throw new Error("Configure the queue, application URL, email provider and database before starting a worker.");
}
const worker = new Worker<Update>(queueName, async job => {
  if (!job.id) throw new Error("Missing delivery identifier");
  await deliverBuyerUpdate(job.data, job.id);
}, { connection: {url, maxRetriesPerRequest: null}, concurrency: 2 });
worker.on("error", () => log("worker.connection_failed","error"));
worker.on("failed", () => log("worker.delivery_failed","error"));
worker.on("completed", () => log("worker.delivered"));
async function stop() {
  await worker.close();
  await prisma.$disconnect();
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
