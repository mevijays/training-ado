Both work the same way: you register the server in an MCP client (VS Code with Copilot, Claude Code, Claude Desktop), sign in, then ask in plain English.

## VS Code with GitHub Copilot (easiest)

Create `.vscode/mcp.json` with both servers:

```json
{
  "servers": {
    "ado": {
      "type": "http",
      "url": "https://mcp.dev.azure.com/{organization}",
      "headers": { "X-MCP-Readonly": "true" }
    },
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/"
    }
  }
}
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
claude mcp add ado -- npx -y @azure-devops/mcp {organization}
```

The hosted server also works with Claude Code, but only with a custom Microsoft Entra app registration.

Run `/mcp` inside Claude Code to check the connections. For Claude Desktop, use the local Azure DevOps server, because Entra ID doesn't support the client registration that the hosted one needs.

