// Receives GitHub webhooks and Azure DevOps service hooks. No packages needed.
// GitHub: signature check. Azure DevOps: basic authentication.
const crypto = require('node:crypto');
const http = require('node:http');

const { GITHUB_SECRET = '', ADO_USER = 'ado', ADO_PASSWORD = '', PORT = 3000 } = process.env;

function same(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function isGitHub(req, body) {
  if (!GITHUB_SECRET) return false;
  const mac = crypto.createHmac('sha256', GITHUB_SECRET).update(body).digest('hex');
  return same(req.headers['x-hub-signature-256'] || '', `sha256=${mac}`);
}

function isAzureDevOps(req) {
  if (!ADO_PASSWORD) return false;
  const expected = Buffer.from(`${ADO_USER}:${ADO_PASSWORD}`).toString('base64');
  return same(req.headers.authorization || '', `Basic ${expected}`);
}

http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    const trusted = req.url === '/github' ? isGitHub(req, body) : req.url === '/ado' && isAzureDevOps(req);
    if (!trusted) {
      res.writeHead(401).end('rejected\n');
      return console.log(`rejected ${req.method} ${req.url}`);
    }
    let event;
    try {
      event = JSON.parse(body);
    } catch {
      return res.writeHead(400).end('not JSON\n');
    }
    res.writeHead(202).end('accepted\n'); // answer first, work later
    console.log(`accepted ${req.headers['x-github-event'] || event.eventType}: ${event.message?.text || event.action || ''}`);
  });
}).listen(PORT, () => console.log(`Listening on ${PORT}`));
