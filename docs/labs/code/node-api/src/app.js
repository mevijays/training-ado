const express = require('express');
const { priceWithDiscount } = require('./price');

function createApp(env = process.env) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/', (req, res) => {
    res.json({
      message: env.GREETING || 'Hello from AZ-401',
      version: env.APP_VERSION || 'local',
      slot: env.SLOT_NAME || 'none',
    });
  });

  app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

  app.get('/price', (req, res) => {
    try {
      const total = priceWithDiscount(Number(req.query.price), Number(req.query.percent));
      res.json({ total });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  return app;
}

module.exports = { createApp };
