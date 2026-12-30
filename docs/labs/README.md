# AZ-401 lab guide

Practical exercises only. Each page links to the matching [theory module](../theory/README.md). Start with **[Lab 0: Prepare your lab environment](00-setup.md)**.

| Mark | Meaning |
| --- | --- |
| 💰 | Creates paid Azure resources, or needs a paid licence. Delete them on the same day |
| 🤖 | Uses GitHub Copilot or another AI agent |
| 🏢 | Needs an Azure DevOps organization connected to Microsoft Entra ID |

| # | Labs | Without Azure and licences you can do |
| --- | --- | --- |
| 0 | [Setup](00-setup.md) | Everything except the service connection |
| 1 | [Introduction to DevOps](01-introduction-to-devops.md) | Organization, first pipeline, first action, agent files |
| 2 | [Version control with Git](02-version-control-with-git.md) | All Git labs, policies, reviews, recovery, LFS |
| 3 | [Azure Boards](03-azure-boards.md) | Backlog, sprint, Kanban, queries, traceability, metrics |
| 4 | [Collaboration, docs and MCP](04-collaboration-docs-mcp.md) | Wiki, release notes, local MCP server, webhooks |
| 5 | [Build tools](05-build-tools.md) | Maven, Gradle, npm, .NET, Docker, local registry |
| 6 | [CI pipelines and testing](06-ci-pipelines-and-testing.md) | Everything except Azure Load Testing and Managed DevOps Pools |
| 7 | [Deployments and IaC](07-deployments-and-iac.md) | Blue-green, canary, flags, failover, hotfix and expand-contract as simulations |
| 8 | [Package management](08-package-management.md) | All: npm, NuGet, Maven, Python, Universal, GitHub Packages |
| 9 | [GitHub Actions and Agentic Workflows](09-github-actions-and-agentic-workflows.md) | All workflow labs in a public repository |
| 10 | [Security and compliance](10-security-and-compliance.md) | Permissions, secret scanning, SBOM, certificates, CodeQL in a public repository |
| 11 | [Monitoring and AI agents](11-monitoring-and-ai-agents.md) | Dashboards, KQL incident simulation, tracing, alerts |
| 12 | [Live projects](12-live-projects.md) | Java API locally, React, your own pipeline task |

## Choose your path

| You have | Do |
| --- | --- |
| **One day, no Azure** | 0, 1.3, 2.1–2.4, 3.1, 3.6, 6.1–6.5, 7.2, 11.4, 11.5 |
| **One week** | Modules 0 to 6, then 7.1, 7.15, 8.2, 9.1–9.5, 10.1, 10.7, 11.4–11.11 |
| **The complete course** | All modules in order. Module 12 joins everything |
| **Two days before the exam** | The question tables and simulations, and each lab that is red in [Lab 12.9](12-live-projects.md#lab-129-final-project-and-exam-check) |

## Sample code

[`code/`](code/) has small applications, infrastructure files and simulations. [Lab 0.6](00-setup.md#06-create-the-lab-repository) copies them into your own repository.

## Rules for all labs

1. Use your **own** project (`az401-labs`), never one with real work.
2. Run the *Clean up* section, first for everything marked 💰.
3. Never put a real secret into a file, a prompt or a screenshot.
4. An agent proposes. You check, and you are responsible for the result.

Portal menus change. If a button has a new name, look at the linked theory page and its sources.
