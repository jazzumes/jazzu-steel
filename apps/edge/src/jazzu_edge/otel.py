"""OpenTelemetry bootstrap for the edge agent.

No-op unless OTEL_EXPORTER_OTLP_ENDPOINT is set. Both CLIs
(oes_watcher, modbus_poller) call init_otel() at startup.
"""

from __future__ import annotations

import os


def init_otel(service_name: str) -> None:
    endpoint = os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT")
    if not endpoint:
        return
    # Lazy imports — keeps cold-start fast when telemetry is off.
    from opentelemetry import trace
    from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
    from opentelemetry.sdk.resources import Resource
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import BatchSpanProcessor

    resource = Resource.create({
        "service.name": service_name,
        "service.version": os.environ.get("SERVICE_VERSION", "0.0.1"),
        "deployment.environment": os.environ.get("DEPLOY_ENV", "edge"),
    })
    provider = TracerProvider(resource=resource)
    exporter = OTLPSpanExporter(endpoint=f"{endpoint}/v1/traces")
    provider.add_span_processor(BatchSpanProcessor(exporter))
    trace.set_tracer_provider(provider)
