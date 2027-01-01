import "server-only";
import { Queue } from "bullmq";
import { randomUUID } from "node:crypto";
import { log } from "./observability";
import { deliverBuyerUpdate } from "./deliver-update";

export type Update = {orderId: string; kind: "PROGRESS_UPDATE" | "ORDER_UPDATED"; detail: string};
export const queueName = "buyer-updates-" + (process.env.THREADLINE_NAMESPACE || "default");
let queue: Queue<Update> | undefined;

export async function scheduleUpdate(data: Update) {
  const id = randomUUID();
  try {
    const url = process.env.QUEUE_REDIS_URL;
    if (!url) {
      if (process.env.THREADLINE_DISTRIBUTED === "1") throw new Error("Shared queue required");
      return await deliverBuyerUpdate(data, id);
    }
    if (!queue) {
      queue = new Queue<Update>(queueName, {connection: {url, connectTimeout: 2000, maxRetriesPerRequest: 1, commandTimeout: 3500}});
      queue.on("error", () => log("queue.connection_failed", "error"));
    }
    await queue.add(data.kind, data, {jobId: id, attempts: 5, backoff: {type: "exponential", delay: 10000},
      removeOnComplete: true, removeOnFail: {age: 86400, count: 1000}});
  } catch {
    // The business transaction has already committed. Do not prompt a duplicate order update.
    log("buyer.notification_failed", "error");
  }
}
