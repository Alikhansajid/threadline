import type { Instrumentation } from "next";

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT || process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT) {
    const { registerOTel } = await import("@vercel/otel");
    registerOTel({ serviceName: "threadline" });
  }
}

export const onRequestError: Instrumentation.onRequestError = async (_error, request, context) => {
  // Only the route template is safe to log. URLs and errors can contain private data.
  console.error(JSON.stringify({ time: new Date().toISOString(), level: "error", event: "request.failed",
    method: request.method, route: context.routePath, kind: context.routeType }));
};
