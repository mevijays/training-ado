// Two small services in one file: "web" calls "api", and "api" does some slow work.
const express = require('express');
const { trace, SpanStatusCode } = require('@opentelemetry/api');

const app = express();
const tracer = trace.getTracer('shop');
const role = process.env.ROLE;
const port = Number(process.env.PORT);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (role === 'web') {
  app.get('/order/:items', async (req, res) => {
    const items = encodeURIComponent(req.params.items);
    const answer = await fetch(`${process.env.API_URL}/price/${items}`);
    res.status(answer.status).send(await answer.text());
  });
} else {
  app.get('/price/:items', async (req, res) => {
    const count = Number(req.params.items);
    // The problem to find: one query for each item, one after the other.
    for (let i = 1; i <= Math.min(count, 50); i += 1) {
      await tracer.startActiveSpan('SELECT price', async (span) => {
        span.setAttribute('item.number', i);
        await wait(20);
        span.end();
      });
    }
    if (!Number.isInteger(count) || count < 1) {
      trace.getActiveSpan()?.setStatus({ code: SpanStatusCode.ERROR, message: 'items must be a positive integer' });
      return res.status(500).json({ error: 'Unexpected number of items' });
    }
    return res.json({ items: count, total: count * 10 });
  });
}

const server = app.listen(port, (error) => {
  if (error) throw error; // for example: the port is already in use
  console.log(`${role} listens on ${port}`);
});

// The OpenTelemetry loader handles SIGTERM to send the last spans, but it does not end the process.
process.on('SIGTERM', () => {
  server.close();
  setTimeout(() => process.exit(0), 1000);
});
