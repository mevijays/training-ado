# Module 1 theory: DevOps, Azure DevOps and Agentic DevOps

**Exam area:** Design and implement processes and communications (15–20%)
**Practice this:** [Module 1 labs](../labs/01-introduction-to-devops.md)

## 1. What is DevOps?

DevOps is the union of people, process and products to deliver value to users continuously. It is a way of working, not a tool or a job title.

Before DevOps, developers were rewarded for shipping change and operations were rewarded for avoiding it. Work was thrown over a wall, releases were large and rare, and every release was risky. DevOps gives one team ownership of the whole path from idea to running service.

```mermaid
flowchart LR
  Plan --> Code --> Build --> Test --> Release --> Deploy --> Operate --> Monitor --> Plan
```

The last arrow matters most. Without feedback from production into planning, you only have an automated delivery line.

## 2. Principles and benefits

| Principle | In practice |
| --- | --- |
| Flow | Small batches, limited work in progress, automated path to production |
| Feedback | Tests, telemetry and user signals arrive in minutes, not weeks |
| Continuous learning | Blameless reviews, experiments, time reserved for improvement |
| Shared ownership | The team that builds the service also runs it |
| Shift left | Security, quality and compliance checks happen as early as possible |

The benefits are measured with the DORA metrics:

| Metric | Question it answers | Type |
| --- | --- | --- |
| Deployment frequency | How often do we deploy to production? | Throughput |
| Lead time for changes | How long from commit to production? | Throughput |
| Change failure rate | What share of deployments cause a failure? | Stability |
| Failed deployment recovery time | How long to recover from a failed deployment? | Stability |

High performers improve throughput and stability **together**. Small changes are easier to test, review and roll back, so speed and safety do not trade off.

## 3. DevOps practices

| Practice | Meaning | Where you will see it |
| --- | --- | --- |
| Continuous integration (CI) | Merge often; every merge is built and tested | Module 6 |
| Continuous delivery (CD) | Every good build *can* go to production; a person decides when | Module 7 |
| Continuous deployment | Every good build *does* go to production, with no manual step | Module 7 |
| Infrastructure as code (IaC) | Infrastructure is defined in versioned files | Module 7 |
| Configuration management | Settings are controlled, versioned and drift is detected | Module 7 |
| Continuous monitoring | Telemetry feeds alerts and the backlog | Module 11 |
| DevSecOps | Security is part of each stage | Module 10 |

**Common exam trap:** *delivery* keeps a manual decision before production; *deployment* does not.

## 4. Culture and collaboration

- **Blameless postmortems** ask what allowed the failure, not who caused it.
- **Cross-functional teams** own a product end to end, so fewer handoffs are needed.
- **Working agreements** (definition of done, on-call rules, review times) are written down.
- **Conway's law:** system design mirrors communication structure. Structure teams around products, not layers.

## 5. Introduction to Azure DevOps

Azure DevOps is a suite of services for the whole lifecycle. It comes in two forms:

| | Azure DevOps Services | Azure DevOps Server |
| --- | --- | --- |
| Hosting | Microsoft cloud | Your own servers |
| Updates | Every few weeks (sprints) | Periodic releases |
| Microsoft-hosted agents | Yes | No |
| MCP server, Advanced Security, audit log | Yes | No |

### The services

| Service | Purpose | GitHub equivalent |
| --- | --- | --- |
| Azure Boards | Work items, backlogs, sprints, boards, queries | Issues and Projects |
| Azure Repos | Private Git repositories, pull requests, policies | Repositories |
| Azure Pipelines | CI/CD for any language and cloud | Actions |
| Azure Test Plans | Manual, exploratory and user acceptance testing | (partner tools) |
| Azure Artifacts | Package feeds | Packages |

You can use one service without the others. A very common setup is code in GitHub with planning in Azure Boards, or code in GitHub with builds in Azure Pipelines.

## 6. Organization, project, team

```mermaid
flowchart TD
  T[Microsoft Entra tenant - optional] --> O[Organization]
  O --> P1[Project A]
  O --> P2[Project B]
  P1 --> R[Repos, pipelines, feeds]
  P1 --> TM1[Team: api devs]
  P1 --> TM2[Team: frontend devs]
  TM1 --> AB[Own area path, backlog, board, iterations]
```

- **Organization:** the billing, identity and policy boundary, for example `https://dev.azure.com/contoso`.
- **Project:** the boundary for permissions, process and repositories.
- **Team:** owns one or more **area paths**, and has its own backlog, board, capacity and dashboards.

**How many projects?** Prefer one project with several teams when people share work, code and reporting. Create separate projects when you need hard permission boundaries or a different process.

### Organization identity: Entra ID or Microsoft account

An organization is backed either by a Microsoft Entra tenant or by personal Microsoft accounts (MSA). This choice affects many later topics:

| Capability | Entra-backed | MSA-backed |
| --- | --- | --- |
| Conditional Access, groups from Entra | Yes | No |
| Service principals and managed identities as users | Yes | No |
| Audit log and audit streaming | Yes | No |
| **Remote** Azure DevOps MCP server | Yes | No, use the local server |

For real work, connect the organization to Entra ID. For learning, an MSA-backed organization is fine for most labs.

### Project settings that matter

| Setting | Options | Note |
| --- | --- | --- |
| Visibility | Private | Public projects are retired; existing ones convert to private from 2027. Use GitHub for open source |
| Version control | Git or TFVC | Choose Git. TFVC exists for older code |
| Work item process | Basic, Agile, Scrum, CMMI | Can be customized through an inherited process (Module 3) |

### Access levels

| Level | Typical use |
| --- | --- |
| Stakeholder | Free. View and edit work items; limited or no repo access |
| Basic | Boards, Repos, Pipelines, Artifacts. The first five users are free |
| Basic + Test Plans | Adds full test management |
| Visual Studio subscriber | Detected automatically from the subscription |

An **access level** controls which *features* a user can open. A **permission** controls what they can *do* there. A user needs both.

## 7. Navigating the portal

| Area | What it holds |
| --- | --- |
| Overview | Summary, dashboards, wiki |
| Boards / Repos / Pipelines / Test Plans / Artifacts | The services |
| Project settings | Teams, permissions, service connections, agent pools, repositories, retention |
| Organization settings | Users, billing, policies, extensions, Entra connection, auditing, parallel jobs |
| User settings | Personal access tokens, SSH keys, notifications, preview features |

The search bar searches code, commits, work items, wiki pages and packages.

## 8. Configuring projects in GitHub

GitHub's hierarchy is **enterprise → organization → repository**. Planning is done with **GitHub Projects**, which can span repositories.

| Need | Azure DevOps | GitHub |
| --- | --- | --- |
| Group people | Team | Team |
| Plan work | Backlog, board, sprint | Project with table, board and roadmap layouts |
| Custom data | Custom fields in an inherited process | Project fields, issue types |
| Iterations | Iteration path | Iteration field |
| Hierarchy | Epic → Feature → Story → Task | Sub-issues |

## 9. Introduction to Agentic DevOps

**Agentic DevOps** adds AI agents to the lifecycle. An agent does not only suggest text. It reads context, uses tools, takes several steps towards a goal, and checks its own results, within limits you set.

| Mode | Who drives | Example |
| --- | --- | --- |
| Assistant | Human asks, AI answers | Copilot Chat explains a pipeline error |
| Semi-autonomous | AI acts, human approves each important step | Agent mode edits files; you review the diff |
| Autonomous | AI runs a bounded task and reports | Copilot cloud agent opens a draft PR; an agentic workflow triages issues |

Choose autonomy by **risk**: the harder an action is to reverse, the more human approval it needs.

### 9.1 AI-assisted DevOps with GitHub Copilot

| Surface | Use |
| --- | --- |
| Code completion and chat in the IDE | Write code, tests, YAML, Bicep and KQL |
| Agent mode | Multi-step edits with tools and MCP servers |
| Copilot CLI | Agentic work in the terminal |
| Copilot cloud agent (coding agent) | Give it an issue or work item; it works in an isolated environment and opens a draft PR |
| Copilot code review | Reviews pull requests in GitHub, and in Azure Repos (generally available there since late 2026) |
| GitHub Copilot app | Desktop app for running several agent sessions; Azure DevOps support is in public preview |

### 9.2 Agents, skills and loops

| Term | Meaning | Where it is defined |
| --- | --- | --- |
| **Instructions** | Always-on guidance for the repository | `AGENTS.md`, `.github/copilot-instructions.md` |
| **Agent** | A model plus instructions, tools and limits, with a role | `.github/agents/*.agent.md` |
| **Skill** | A folder of instructions, scripts and resources loaded only when relevant | `.github/skills/<name>/SKILL.md` |
| **Loop** | The repeated cycle: plan → act → observe → adjust | Agent runtime, with limits you set |

```mermaid
flowchart LR
  G[Goal] --> P[Plan] --> A[Act with a tool] --> O[Observe result] --> C{Done?}
  C -- no, attempts left --> P
  C -- yes --> R[Report]
  C -- limit reached --> H[Stop and ask a human]
```

A loop without an exit condition wastes money and can do harm. Always define: what "done" means, the maximum attempts, and what to do when stuck.

### 9.3 Model Context Protocol (MCP)

MCP is an open standard that lets AI clients use external tools and data in a uniform way. Without it, every AI tool needs its own integration with every system.

```mermaid
flowchart LR
  U[You] --> C[MCP client: VS Code, Copilot CLI, Claude Code]
  C <--> S1[Azure DevOps MCP server]
  C <--> S2[GitHub MCP server]
  C <--> S3[Azure MCP server]
  S1 --> ADO[(Work items, repos, pipelines)]
```

- **Client/host:** the AI application you talk to.
- **Server:** exposes **tools** (actions), **resources** (data) and **prompts** (templates).
- **Transport:** `stdio` for a local process, streamable HTTP for a remote server.

The server acts with *your* permissions. Content it returns (work items, wiki pages, logs) may contain text written to manipulate the model. Treat it as data, not instructions. Module 4 covers this in depth.

## 10. Exam cues

- "Free users who only need to update work items" → **Stakeholder** access.
- "Manual approval before production" → continuous **delivery**, not deployment.
- "Teams need separate backlogs but shared code" → one project, several **teams with area paths**.
- "Repeatable, task-specific procedure loaded when needed" → a **skill**. "Rules for every task" → **instructions** (`AGENTS.md`).
- "Connect an AI assistant to live work items" → **MCP server**.

## 11. Check yourself

1. Why can deployment frequency and stability improve at the same time?
2. What does an access level control that a permission does not?
3. When would you create a second project rather than a second team?
4. Name three things a safe agent loop must define.

<details><summary>Answers</summary>

1. Small batches are easier to test, review and roll back, so each deployment carries less risk.
2. Which features are available at all (for example Test Plans). Permissions control actions inside a feature.
3. When you need a hard permission boundary or a different process, or the work is truly unrelated.
4. A definition of done, a maximum number of attempts, and what to do when it is stuck.
</details>

## Sources

- [What is DevOps?](https://learn.microsoft.com/en-us/devops/what-is-devops)
- [About projects and scaling your organization](https://learn.microsoft.com/en-us/azure/devops/organizations/projects/about-projects)
- [About access levels](https://learn.microsoft.com/en-us/azure/devops/organizations/security/access-levels)
- [Azure DevOps MCP Server](https://learn.microsoft.com/en-us/azure/devops/mcp-server/mcp-server-overview)
- [About agent skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills)
