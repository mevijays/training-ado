Both work the same way: you register the server in an MCP client (VS Code with Copilot, Claude Code, Claude Desktop), sign in, then ask in plain English.

## VS Code with GitHub Copilot (easiest)

Create `.vscode/mcp.json` or ` ~/.copilot/mcp-config.json`with both servers:

```json
{
  "mcpServers": {
    "microsoft/azure-devops-mcp": {
      "tools": [
        "*"
      ],
      "type": "stdio",
      "command": "npx",
      "args": [
        "-y",
        "@azure-devops/mcp@latest",
        "mevijays",
        "--authentication",
        "azcli"
      ],
      "env": {
        "NODE_OPTIONS": "--require /Users/vijay/.config/ado-mcp/ado-msa.cjs"
      }
    }
  }
}
```
The healper file requires in case of personal account auth of az cli is being used.
```nodejs
// Adds the header Microsoft's own "az devops" sends, so Azure DevOps uses the personal Microsoft account.
const https = require('node:https');
const H = 'X-VSS-ForceMsaPassThrough';
const ok = h => { h = String(h || '').toLowerCase().split(':')[0]; return h === 'dev.azure.com' || h.endsWith('.dev.azure.com') || h.endsWith('.visualstudio.com'); };
const request = https.request;
https.request = function (...a) {
  const o = a.find(x => x && typeof x === 'object' && !(x instanceof URL));
  const u = a[0] instanceof URL ? a[0] : typeof a[0] === 'string' ? new URL(a[0]) : null;
  if (o && !Array.isArray(o.headers) && ok(u ? u.hostname : o.hostname || o.host)) o.headers = { ...o.headers, [H]: 'true' };
  return request.apply(this, a);
};
const f = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (!ok(url.hostname)) return f(input, init);
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  headers.set(H, 'true');
  return f(input, { ...init, headers });
};
```
Start both servers from the MCP view, sign in (Microsoft Entra for Azure DevOps, OAuth for GitHub), then use Copilot Chat in Agent mode. You need VS Code 1.101 or later.

## Claude Code

**GitHub:** create a fine-grained token, export it as `GITHUB_PAT`, then run:

```bash
claude mcp add --transport http github https://api.githubcopilot.com/mcp/ \
  --header "Authorization: Bearer $GITHUB_PAT"
```

**Azure DevOps:** the local server is the simplest route and needs Node.js 20+:

```bash
claude mcp add --scope user ado -- npx -y @azure-devops/mcp {organization}
```

The hosted server also works with Claude Code, but only with a custom Microsoft Entra app registration.

Run `/mcp` inside Claude Code to check the connections. For Claude Desktop, use the local Azure DevOps server, because Entra ID doesn't support the client registration that the hosted one needs.

