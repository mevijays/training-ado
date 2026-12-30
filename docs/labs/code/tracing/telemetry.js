// Must be loaded before the application, so that HTTP and Express can be instrumented.
if (process.env.APPLICATIONINSIGHTS_CONNECTION_STRING) {
  // Azure Monitor OpenTelemetry Distro
  const { useAzureMonitor } = require('@azure/monitor-opentelemetry');
  useAzureMonitor();
  console.log('Telemetry goes to Application Insights');
} else {
  // Local: standard OTLP export, for example to Jaeger on port 4318
  // Jaeger accepts traces only. Cloud detectors are not needed on a laptop.
  process.env.OTEL_METRICS_EXPORTER ??= 'none';
  process.env.OTEL_LOGS_EXPORTER ??= 'none';
  process.env.OTEL_NODE_RESOURCE_DETECTORS ??= 'env,host,os';
  require('@opentelemetry/auto-instrumentations-node/register');
  console.log('Telemetry goes to', process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4318');
}
