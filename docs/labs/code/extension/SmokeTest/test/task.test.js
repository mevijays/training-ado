// Runs the task as the agent does: inputs are environment variables INPUT_<NAME>.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');

let server, base;
let flaky = 0;

before(async () => {
  server = http.createServer((req, res) => {
    if (req.url === '/ok') return res.end('{"status":"ok"}');
    if (req.url === '/flaky' && ++flaky >= 3) return res.end('ok');
    res.writeHead(503).end('starting');
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

function runTask(inputs) {
  const env = { ...process.env, INPUT_EXPECTEDSTATUS: '200', INPUT_ATTEMPTS: '1', INPUT_DELAYSECONDS: '0' };
  for (const [name, value] of Object.entries(inputs)) env[`INPUT_${name.toUpperCase()}`] = value;
  return new Promise((done) =>
    execFile(process.execPath, [path.join(__dirname, '..', 'index.js')], { env, cwd: os.tmpdir() }, (_e, stdout) => done(stdout)));
}

test('succeeds and sets an output variable', async () => {
  const out = await runTask({ url: `${base}/ok`, expectedText: '"ok"' });
  assert.match(out, /task\.complete result=Succeeded/);
  assert.match(out, /task\.setvariable variable=durationMs;isOutput=true/);
});

test('tries again until the service is ready', async () => {
  const out = await runTask({ url: `${base}/flaky`, attempts: '5' });
  assert.match(out, /Healthy after 3 attempt/);
});

test('fails when the status is wrong', async () => {
  const out = await runTask({ url: `${base}/down` });
  assert.match(out, /status 503, expected 200/);
  assert.match(out, /task\.complete result=Failed/);
});

test('fails when the text is missing', async () => {
  assert.match(await runTask({ url: `${base}/ok`, expectedText: 'ready' }), /does not contain "ready"/);
});

test('does not print the query string', async () => {
  assert.doesNotMatch((await runTask({ url: `${base}/down?token=abc123` })).replace(/##vso\[task\.debug\].*/g, ''), /abc123/);
});

for (const [name, inputs] of [
  ['a missing url', {}],
  ['a file address', { url: 'file:///etc/passwd' }],
  ['a bad number', { url: 'http://localhost', attempts: 'many' }],
]) {
  test(`rejects ${name}`, async () => {
    assert.match(await runTask(inputs), /task\.complete result=Failed/);
  });
}
