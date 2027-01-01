import "server-only";
import { trace } from "@opentelemetry/api";

export function log(event: string, level: "info" | "error" | "warn" = "info", durationMs?: number) {
  const span = trace.getActiveSpan()?.spanContext();
  console[level](JSON.stringify({ time: new Date().toISOString(), level, event, durationMs,
    traceId: span?.traceId, spanId: span?.spanId }));
}
