---
name: pipeline-failure-triage
description: Find the root cause of a failed GitHub Actions or Azure Pipelines run. Use when a build, test or deployment fails.
---
# Pipeline failure triage
1. Fetch the failed run and its logs through the GitHub or Azure DevOps MCP server.
2. Find the first real error, not the last line.
3. Classify it: code, test (check for flakiness), dependency, permission, or agent/runner.
4. Compare with the last successful run.
5. Report cause, evidence and smallest fix. Do not re-run a deployment without approval.
