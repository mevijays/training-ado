const request = require('supertest');
const { createApp } = require('../src/app');

const app = createApp({ GREETING: 'hi', APP_VERSION: '1.2.3' });

test('GET / returns greeting and version', async () => {
  const res = await request(app).get('/');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ message: 'hi', version: '1.2.3', slot: 'none' });
});

test('GET / uses defaults when nothing is configured', async () => {
  const res = await request(createApp({})).get('/');
  expect(res.body.version).toBe('local');
});

test('GET /healthz is ok', async () => {
  const res = await request(app).get('/healthz');
  expect(res.body.status).toBe('ok');
});

test('GET /price calculates the total', async () => {
  const res = await request(app).get('/price?price=100&percent=10');
  expect(res.body.total).toBe(90);
});

test('GET /price rejects bad input', async () => {
  const res = await request(app).get('/price?price=100&percent=500');
  expect(res.status).toBe(400);
});
