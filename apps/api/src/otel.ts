// OpenTelemetry bootstrap. Imported BEFORE any other module in main.ts
// so instrumentation hooks attach before NestJS / Prisma / express load.
//
// Disabled by default. Set OTEL_EXPORTER_OTLP_ENDPOINT (and optionally
// OTEL_EXPORTER_OTLP_HEADERS for Grafana Cloud auth) to turn it on.
//
// We use auto-instrumentation: HTTP, express, Prisma, ioredis are all
// captured automatically — no manual span code needed in services.

import { NodeSDK } from "@opentelemetry/sdk-node";
import { Resource } from "@opentelemetry/resources";
import { SemanticResourceAttributes } from "@opentelemetry/semantic-conventions";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";

const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
if (endpoint) {
  const sdk = new NodeSDK({
    resource: new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: process.env.OTEL_SERVICE_NAME ?? "jazzu-api",
      [SemanticResourceAttributes.SERVICE_VERSION]: process.env.SERVICE_VERSION ?? "0.0.1",
      [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV ?? "development",
    }),
    traceExporter: new OTLPTraceExporter({ url: `${endpoint}/v1/traces` }),
    instrumentations: [getNodeAutoInstrumentations({
      // fs noise drowns out everything useful — disable.
      "@opentelemetry/instrumentation-fs": { enabled: false },
    })],
  });

  sdk.start();
  console.log(`OpenTelemetry started → ${endpoint}`);

  process.on("SIGTERM", () => {
    sdk.shutdown().then(() => console.log("OpenTelemetry shut down"));
  });
}
