import "server-only";
import { scheduleUpdate } from "./notification-jobs";

export async function notifyBuyersOfProgress(orderId: string, details?: {stageName?: string}) {
  await scheduleUpdate({orderId, kind: "PROGRESS_UPDATE", detail: details?.stageName ? " in " + details.stageName : ""});
}

export async function notifyBuyersOfOrderUpdate(orderId: string, fields?: string[]) {
  await scheduleUpdate({orderId, kind: "ORDER_UPDATED", detail: fields?.length ? " (" + fields.join(", ") + ")" : ""});
}
