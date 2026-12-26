SKILL pipeline yaml review
 · MD
---
name: pipeline-yaml-review
description: Review GitHub Actions or Azure Pipelines YAML for security and reliability. Use when a workflow or pipeline file is written or changed.
---
# Pipeline YAML review
1. Secrets: none in plain text. They come from Key Vault, GitHub secrets or variable groups.
2. Identity: OIDC (GitHub) or workload identity federation service connection (Azure Pipelines).
3. Permissions: GitHub jobs declare least-privilege `permissions:`.
4. Supply chain: third-party actions pinned to a commit SHA.
5. Reuse: repeated steps moved to reusable workflows or YAML templates.
6. Release safety: production uses an environment with approvals and checks.
7. Order: `needs:` (GitHub) or `dependsOn:` (Azure) is correct.
 
Report findings as: severity, line, problem, fix.
