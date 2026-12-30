# Module 12 theory: Designing the live projects

**Exam area:** Brings all areas together
**Practice this:** [Module 12 labs](../labs/12-live-projects.md)

This module explains the *design* behind the projects. Read it before you build.

## 1. A reference delivery design

```mermaid
flowchart LR
  W[Work item] --> B[Branch] --> PR[Pull request: build, test, scan, review]
  PR --> M[main] --> CI[Build once, version, publish] --> R[(ACR / feed)]
  R --> D[Dev] --> S[Staging + smoke and load test] --> G{Checks} --> P[Production: slot or canary]
  P --> MON[Monitor] --> W
```

| Decision | Choice in this course | Alternative |
| --- | --- | --- |
| Branching | GitHub flow | Release branches for several versions |
| Artifact | One image per commit | Package from a feed |
| Version | `1.0.<BuildId>` + commit SHA | SemVer from tags |
| Identity | Workload identity federation | None that stores a secret |
| Infrastructure | Bicep in the same repository | Terraform |
| Approval | Environment check | Classic pre-deployment approval |

## 2. Java API: design notes

- **Stages:** build and test → image → deploy to dev → deploy to production.
- `mvn verify` runs tests and a **coverage rule**. The build fails if coverage is too low. This is a gate that works the same on a laptop and in CI.
- The jar is built **once** and copied into the image. The pipeline does not compile again.
- The API has separate **liveness** ("restart me") and **readiness** ("send me traffic") endpoints. Do not check the database in liveness: a database problem would restart every pod.
- JVM in a container: set a memory limit and use `-XX:MaxRAMPercentage`, or the pod may be killed (`OOMKilled`).
- Rollback: Helm keeps the history of releases.

## 3. React front end: design notes

- The output is static files. Hosting options:

| Host | Choose when |
| --- | --- |
| **Azure Static Web Apps** | Simple site with preview environments for each PR |
| App Service | Slots needed, or same platform as the API |
| Storage + Front Door | Very high traffic, global |
| Container (nginx) on AKS | Everything runs on AKS |

- **Run-time configuration:** load `/config.json` at start, so one build works in all environments.
- Cache files with a hash in the name for a long time, but `index.html` for a very short time. Otherwise users keep the old version.
- Everything in the bundle is **public**. Never put a secret in a front-end variable.
- Test levels: component tests with Vitest, a few browser tests on the deployed site.

## 4. Extending Azure DevOps with the Marketplace

| Extension type | Adds |
| --- | --- |
| Pipeline task | A step in pipelines |
| Dashboard widget | A tile |
| Hub or tab | A page in the portal |
| Work item form control | A field with special behaviour |
| Decorator | Steps added to **every** pipeline in the organization |

**Before installing:** who is the publisher (verified?), which **scopes** does it ask for, is it maintained, what does it cost, does it run on hosted agents? Users can *request* an extension; organization owners approve it. A **decorator** is powerful and should come only from your own team.

**Your own extension** needs `vss-extension.json`, one folder per task with `task.json`, and the `tfx-cli` tool to package it. Use the **Node24** task handler: the old Node 6, 10 and 16 handlers were removed from the agent in November 2026. Publish privately and **share** with your organization first.

## 5. Agentic DevOps use cases

| Use case | Trigger | Agent does | Person does | Fixed control |
| --- | --- | --- | --- | --- |
| Story to draft PR | Copilot assigned to a work item | Writes code and tests, opens a draft PR | Reviews and merges | Branch rules, required checks |
| Failed pipeline triage | Run fails | Reads logs through MCP, proposes a cause | Confirms | Read-only MCP |
| PR check against the story | PR opened | Compares the diff with acceptance criteria | Decides | Comment only |
| Security fix | New alert | Autofix creates a PR | Reviews | Tests must pass |
| Incident | Alert fires | SRE Agent investigates and proposes | Approves | Review mode, RBAC |
| Learning from an incident | Incident closed | Creates a bug with evidence | Sets priority | Limited create rights |

The pattern is always the same: **agent proposes → deterministic checks verify → person approves → record is kept.**

### Closing the loop

```mermaid
sequenceDiagram
  participant M as Azure Monitor
  participant S as SRE Agent
  participant H as On-call engineer
  participant B as Azure Boards
  participant C as Copilot cloud agent
  M->>S: Alert: error rate high
  S->>S: Correlate with the last deployment
  S->>H: Cause, evidence, proposed rollback
  H->>S: Approve
  S->>B: Create a bug with evidence
  H->>C: Assign the bug
  C->>H: Draft PR with fix and test
  H->>H: Review, merge, deploy
```

### Before you use an agent for real

- [ ] The task is described with a clear definition of done.
- [ ] The identity of the agent has least privilege.
- [ ] Writes are limited and reversible.
- [ ] Untrusted text (issues, logs) cannot trigger dangerous tools.
- [ ] There is a limit for time, turns and cost.
- [ ] Every action is logged and can be traced to a person.
- [ ] You know how to switch it off.
- [ ] You measure whether it helps: acceptance rate, time saved, errors caused.

## 6. Review questions for your project

1. Can you tell which commit runs in production, in less than a minute?
2. How long does a rollback take? When did you last test it?
3. What happens if two people merge at the same time?
4. Which secrets exist? Could any be replaced by federation?
5. If the agent gets a malicious issue, what is the worst thing it can do?

## Sources

- [Develop extensions](https://learn.microsoft.com/en-us/azure/devops/extend/overview)
- [Add a custom pipeline task](https://learn.microsoft.com/en-us/azure/devops/extend/develop/add-build-task)
- [Azure Static Web Apps](https://learn.microsoft.com/en-us/azure/static-web-apps/overview)
- [Spring Boot Kubernetes probes](https://docs.spring.io/spring-boot/reference/actuator/endpoints.html)
