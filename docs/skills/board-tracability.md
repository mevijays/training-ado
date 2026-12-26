---
name: boards-traceability
description: Link GitHub commits and pull requests to Azure Boards work items. Use when committing, opening a PR or checking traceability.
---
# Boards traceability
Needs the Azure Boards app for GitHub to be connected to the project.

1. Get the work item ID. If there is none, ask. Do not invent one.
2. Reference it as `AB#<id>` in the commit message and PR description.
3. Use `Fixes AB#<id>` only if merging should complete the item.
4. Read the work item through the Azure DevOps MCP server and confirm the PR matches its acceptance criteria.
