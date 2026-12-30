const tl = require('azure-pipelines-task-lib/task');

function number(name, min, max) {
  const value = Number(tl.getInputRequired(name));
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be a whole number from ${min} to ${max}`);
  }
  return value;
}

async function check(url, status, text) {
  const start = Date.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  const body = await res.text();
  if (res.status !== status) throw new Error(`status ${res.status}, expected ${status}`);
  if (text && !body.includes(text)) throw new Error(`the answer does not contain "${text}"`);
  return Date.now() - start;
}

async function run() {
  const url = new URL(tl.getInputRequired('url'));
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('url must start with http:// or https://');
  const status = number('expectedStatus', 100, 599);
  const attempts = number('attempts', 1, 100);
  const delay = number('delaySeconds', 0, 300);
  const text = tl.getInput('expectedText');

  for (let i = 1; i <= attempts; i++) {
    try {
      const ms = await check(url, status, text);
      tl.setVariable('durationMs', String(ms), false, true);
      tl.setResult(tl.TaskResult.Succeeded, `Healthy after ${i} attempt(s), ${ms} ms`);
      return;
    } catch (err) {
      console.log(`Attempt ${i} of ${attempts}: ${err.cause?.code ?? err.message}`);
      if (i < attempts) await new Promise((done) => setTimeout(done, delay * 1000));
    }
  }
  throw new Error(`${url.origin}${url.pathname} is not healthy after ${attempts} attempt(s)`);
}

run().catch((err) => tl.setResult(tl.TaskResult.Failed, err.message));
