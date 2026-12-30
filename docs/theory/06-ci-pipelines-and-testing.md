# Module 6 theory: Building and testing with Azure Pipelines and GitHub Actions

**Exam area:** Design and implement build and release pipelines (35–40%)
**Practice this:** [Module 6 labs](../labs/06-ci-pipelines-and-testing.md)
**More detail on YAML:** the existing [12-lesson YAML series](../../session/README.MD)

## 1. Continuous integration

CI means every developer merges to the shared branch at least daily, and each change is built and tested automatically.

| Principle | Reason |
| --- | --- |
| Everything needed to build is in the repository | Anyone can reproduce it |
| One command builds and tests | Same steps locally and in CI |
| Build in under about 10 minutes | People wait for it, so they act on it |
| Fix a red build first | A broken `main` blocks everybody |
| Keep the artifact | The tested file is the deployed file |

The usual build tasks are: **restore → build → test → analyse → package → publish**.

## 2. Azure Pipelines or GitHub Actions?

| Consider | Azure Pipelines | GitHub Actions |
| --- | --- | --- |
| Code location | Azure Repos, GitHub, Bitbucket, others | GitHub only |
| Release control | Approvals, business hours, Azure Monitor and REST checks, exclusive lock, templates required | Required reviewers, wait timer, branch rules, custom protection apps |
| Reuse | Templates, `extends`, task groups (classic) | Reusable workflows, composite actions |
| Events | Code, schedule, pipeline, webhook | Almost every repository event (issues, comments, labels, releases) |
| Test reporting | Strong built-in test and coverage UI | Through actions, code quality features |
| Ecosystem | Marketplace tasks | Very large Marketplace of actions |
| Agentic Workflows | No | Yes |
| Classic GUI editor | Yes (legacy) | No |

Rule of thumb: code in GitHub and new → Actions. Complex enterprise releases or code in Azure Repos → Azure Pipelines. Using both is normal, for example Actions for CI and Azure Pipelines for controlled release.

### The same concepts

| Azure Pipelines | GitHub Actions |
| --- | --- |
| Pipeline (`azure-pipelines.yml`) | Workflow (`.github/workflows/*.yml`) |
| Stage | – (use jobs with `needs`) |
| Job | Job |
| Task / script | Action / `run` |
| Agent, pool | Runner, runner group or label |
| `dependsOn` | `needs` |
| `condition` | `if` |
| Variable group | Organization, repository or environment variables and secrets |
| Service connection | OIDC with `azure/login` |
| Environment | Environment |
| Template | Reusable workflow, composite action |

## 3. Structure of a YAML pipeline

```mermaid
flowchart TD
  T[Trigger] --> P[Pipeline]
  P --> S1[Stage: Build] --> S2[Stage: Deploy]
  S1 --> J1[Job A] & J2[Job B]
  J1 --> ST1[Step: script] --> ST2[Step: task]
```

- **Stage:** a major phase and the boundary for approvals. Stages run in sequence by default.
- **Job:** runs on one agent. Jobs in a stage run **in parallel** by default. Each job starts with a clean workspace on hosted agents.
- **Step:** a script or a task. Steps in a job share the file system.

Files do **not** pass between jobs by themselves. Use pipeline artifacts.

### Job types

| Type | Use |
| --- | --- |
| Agent job | Normal work |
| Server (agentless) job, `pool: server` | `ManualValidation`, delay, REST calls |
| Container job | Run steps in an image you choose |
| **Deployment job** | Deploy to an environment with a strategy, history and checks |

Since agent 5.279, the Docker socket is not mounted into Linux container jobs by default. Set `mapDockerSocket: true` only if a job really needs it.

## 4. Triggers

| Trigger | Azure Pipelines | GitHub Actions |
| --- | --- | --- |
| Push | `trigger:` | `on: push` |
| Pull request | Azure Repos: **build validation policy**. GitHub: `pr:` | `on: pull_request` |
| Schedule | `schedules:` with `cron` (UTC) | `on: schedule` |
| Manual | Run button, `parameters` | `workflow_dispatch` with `inputs` |
| After another pipeline | `resources.pipelines` with `trigger` | `workflow_run` |
| Webhook | `resources.webhooks` | `repository_dispatch` |

Things to remember:

- With no `trigger:`, every branch triggers. Use `trigger: none` to switch it off.
- The YAML `pr:` key is **ignored for Azure Repos**.
- `paths` filters are case-sensitive and need `branches` too.
- `batch: true` groups changes that arrive while a run is in progress.
- A schedule runs only if the code changed, unless `always: true`.
- `[skip ci]` in the commit message skips CI.
- In GitHub, `pull_request_target` runs with secrets in the context of the base repository. **Never check out and run fork code with it.**

## 5. Order, parallelism and multi-stage pipelines

| Goal | Use |
| --- | --- |
| Run after another | `dependsOn` |
| Run in parallel | `dependsOn: []` for stages; default for jobs |
| Fan-out, fan-in | Several jobs, then one that depends on all |
| Same job, many versions | `strategy: matrix`, limited by `maxParallel` |
| Split a big test suite | `strategy: parallel: N` (test slicing) |
| Run only on `main` | `condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))` |
| Start a stage by hand | `trigger: manual` on the stage |
| Prevent skipping a stage | `isSkippable: false` |
| Run a stage before earlier ones finish | **Run stage** in the UI, needs the *Manage stage run order* permission |

A custom `condition` replaces the default `succeeded()`. If you forget to include it, the job runs even after a failure.

A **parallel job** is a licence to run one job at a time across the organization. The free Microsoft-hosted tier gives one job, up to 60 minutes per job and 1,800 minutes per month for private projects, and must be enabled on request. One self-hosted parallel job is free.

## 6. Variables, parameters and variable groups

| Syntax | Evaluated | Use |
| --- | --- | --- |
| `${{ parameters.x }}` | At compile time, before the run starts | Templates, choosing structure |
| `$(name)` | Just before a task runs | Normal use in task inputs and scripts |
| `$[ expression ]` | At run time | Conditions, output from other jobs |

| | Variable | Parameter |
| --- | --- | --- |
| Type | String | String, number, boolean, object, step list and more |
| When | Can change during the run | Fixed when the run starts |
| Validation | None | Type and `values:` list |

Prefer parameters for user input, because they are typed and validated.

- **Variable groups** share values across pipelines, and can link to **Azure Key Vault**.
- **Secret variables** are masked in logs and are **not** passed to scripts automatically. Map them with `env:`.
- Set a variable from a script: `echo "##vso[task.setvariable variable=ver;isOutput=true]1.2.3"`.
- Read from another job: `$[ dependencies.JobA.outputs['stepName.ver'] ]`; from another stage: `$[ stageDependencies.StageA.JobA.outputs['stepName.ver'] ]`.
- Priority, highest first: job, stage, pipeline root in YAML, value set at queue time (only if allowed), variable from the UI.

## 7. Reusable pipeline elements

| Element | Use |
| --- | --- |
| **Step, job, stage template** | Insert shared blocks with `template:` |
| **Variable template** | Share variable files |
| **`extends` template** | The pipeline must fit inside a template you control. Best for security |
| **Task group** | Reuse in **classic** pipelines only |
| Template repository | One versioned repository, referenced as a resource with a tag |

Includes add things. `extends` **restricts** things. Combine `extends` with the **Required template** check on an environment or service connection, so nobody can deploy with a pipeline that skipped the security steps.

In YAML, templates replace task groups. When a classic pipeline is exported to YAML, each task group should become a step template.

## 8. Checks and approvals with YAML environments

Approvals are configured on a **resource** (environment, service connection, variable group, agent pool, repository, secure file), **not in the YAML**. So a developer who can edit YAML cannot remove them.

| Check | Purpose |
| --- | --- |
| Approvals | People approve; can block self-approval; approval can be **deferred** to a later time |
| Branch control | Only protected or named branches can deploy |
| Business hours | Deploy only in a time window |
| Invoke REST API / Azure Function | Ask an external system |
| Query Azure Monitor alerts | Do not deploy when alerts are firing |
| Required template | Pipeline must extend a given template |
| Evaluate artifact | Policy for container images |
| Exclusive lock | One run at a time; `lockBehavior: runLatest` or `sequential` |

Checks run **before the stage starts**. All must pass. If the timeout is reached, the stage does not run.

GitHub environments offer required reviewers (up to six), wait timer, deployment branches and tags, environment secrets, and custom protection rules. On Free, Pro and Team plans, required reviewers work only for **public** repositories.

## 9. Agents and runners

| | Microsoft-hosted / GitHub-hosted | Self-hosted | Managed DevOps Pools | GitHub ARC |
| --- | --- | --- | --- | --- |
| Maintained by | Vendor | You | Microsoft, in your subscription | You, on Kubernetes |
| State | New VM for each job | Persistent unless you clean it | Configurable | New pod for each job |
| Private network | No (GitHub larger runners can join a VNet) | Yes | Yes | Yes |
| Custom software | Install in each run | Yes | Custom image | Custom image |
| Cost | Per parallel job or minute | Your machines | Azure VMs + parallel jobs | Your cluster |
| For | Azure Pipelines / GitHub | Both | Azure Pipelines | GitHub Actions |

### Current hosted images (December 2026)

`ubuntu-latest` = Ubuntu 24.04. Ubuntu 26.04 is available as `ubuntu-26.04`. Ubuntu 22.04 is deprecated and is removed in April 2027. `windows-latest` moves to Windows Server 2025 with Visual Studio 2026. Node 6, 10 and 16 task runners have been removed from the agent.

Pin an image (`ubuntu-24.04`) when stability matters, and test the next image early.

### Private self-hosted agents

The agent makes **outbound HTTPS (443)** connections and polls for work. No inbound port is needed. Registration can use a PAT, a **service principal**, or a **device code**. This credential is used only for registration.

Security for self-hosted machines:

- Never use them for **public** repositories: a fork PR could run code on your network.
- Run as a non-admin account, one trust level per pool.
- Prefer ephemeral agents (`--once`, scale sets, Managed DevOps Pools, ARC).
- Authorize pools per pipeline, not "all pipelines".

### Designing agent infrastructure

Ask about: **cost** (minutes, idle machines, people's time), **tools** (GPU, licensed software), **licenses** (parallel jobs, OS), **connectivity** (private endpoints, on-premises), and **maintainability** (patching, image building, scaling).

## 10. Azure Pipelines with GitHub repositories

- Connect with the **Azure Pipelines GitHub App** (recommended), OAuth or PAT. Only the App reports through GitHub Checks.
- Results appear as checks on the PR. Make them required in a ruleset.
- For fork PRs, keep secrets disabled and require a team member's comment (`/azp run`). This can now be set separately for forks and for branches in the same repository.

## 11. Developing pipelines with GitHub Copilot

1. Give context: language, version, agent image, deployment target, identity method.
2. Ask for a small part at a time.
3. Check: do the tasks and versions exist? Are secrets avoided? Are third-party actions pinned?
4. **Validate** before you commit: *Validate* in the pipeline editor, or the preview API, which compiles the YAML without running it. The Azure DevOps MCP server exposes it as `pipelines_write` with `previewRun: true`. For workflows use `actionlint`.
5. Review through a PR like any other code.

Copilot often suggests old task versions. The compiler tells you if a task does not exist, but not that it is deprecated.

## 12. Testing strategy

### Functional and non-functional

| Functional: does it do the right thing? | Non-functional: does it do it well enough? |
| --- | --- |
| Unit, integration, contract, end-to-end, smoke, acceptance | Load, stress, soak, security, accessibility, resilience |

### The test pyramid

| Level | Share | Speed | Runs |
| --- | --- | --- | --- |
| Local checks (lint, format, type check) | – | Seconds | Before commit |
| **Unit** | Most | Milliseconds | Every push |
| **Integration** | Some | Seconds | Every PR, with containers for databases |
| **End-to-end / UI** | Few | Minutes | After deployment to a test environment |
| **Load** | Scheduled | Minutes to hours | Before release, nightly |

**Load test types:** *load* = expected traffic; *stress* = beyond the limit; *spike* = sudden jump; *soak* = long duration, finds leaks.

### Azure Load Testing

A managed service that runs JMeter or Locust scripts, or simple URL tests, at scale. It collects client metrics and server metrics from Azure resources. The test is defined in a YAML file with **failure criteria**, for example `avg(response_time_ms) > 500` or `percentage(error) > 5`. If a criterion is met, the pipeline step fails. That makes the load test a **quality gate**.

### Quality gates and release gates

| | Quality gate | Release gate |
| --- | --- | --- |
| Question | Is this *build* good enough? | Is this the right *moment* to deploy? |
| When | During CI or PR | Before or after a deployment stage |
| Examples | Tests pass, coverage ≥ 80%, no critical alerts | No active Azure Monitor alerts, change approved, no open blocking bugs |

### Test tasks, agents and results

- `PublishTestResults@2` reads JUnit, NUnit, xUnit, VSTest and CTest files. Use `condition: succeededOrFailed()`, or failed tests are never published.
- `Maven@4`, `DotNetCoreCLI@2` and `VSTest@3` can publish results themselves.
- UI tests need a headless browser on the agent, or an agent in interactive mode.
- Document results automatically: the **Tests** tab shows history, duration and failures; link test cases to stories for requirement coverage.

### Code coverage

- Use `PublishCodeCoverageResults@2` (v1 is deprecated). It reads Cobertura, JaCoCo and other XML files.
- **Line** coverage counts lines; **branch** coverage counts decision paths and is stricter.
- Azure Repos can show **diff coverage** on the PR, configured in `azurepipelines-coverage.yml`. It checks only changed lines, which is fair to teams with old code.
- Coverage shows what is **not** tested. It does not prove that tests are good.

### Tests and gates with Copilot and MCP

- Copilot can write tests for uncovered branches. Check that assertions test **behaviour**, not just that code runs.
- With an MCP server the agent can read the failed run and coverage, propose a test, and open a PR.
- The gate itself must stay **deterministic**. An agent may explain or fix a failure; it must not decide that a red gate is fine.

## 13. Maintaining pipelines

### Health

| Signal | Where | Act when |
| --- | --- | --- |
| Failure rate | Pipeline → Analytics → pass rate | Trend goes up |
| Duration | Pipeline duration report, 80th percentile | Longer than your target |
| Flaky tests | Test analytics, flaky test management | Any test that passes and fails on the same code |
| Queue time | Parallel jobs report, pool analytics | Jobs wait regularly |

**Flaky tests** destroy trust. Detect (rerun or custom), mark as flaky so they do not block, create a bug, fix, unmark. Do not simply rerun until green.

### Optimization

| Goal | Techniques |
| --- | --- |
| Time | Cache dependencies, parallel jobs, matrix, test impact analysis, shallow fetch (`fetchDepth: 1`) |
| Cost | Path filters, cancel old runs, batch triggers, right-size agents, shorter retention |
| Reliability | Pinned versions, `retryCountOnTaskFailure`, timeouts, no shared state |
| Performance | Larger agents, prebuilt images, incremental builds |

A **cache** speeds up a run and may be missing. An **artifact** is an output you need to keep. Do not use a cache to pass build output to a deployment.

### Retention

- Set in **Project settings → Pipelines → Settings**: days for artifacts, for runs, for PR runs, and the number of recent runs kept for each pipeline. Retention per pipeline is no longer supported.
- Protect an important run with **Retain**, or by API with a **retention lease**, for example after a production deployment.
- Feeds have their own retention (maximum versions per package). Packages promoted to a view are kept.
- GitHub: artifacts and logs are kept 90 days by default; set `retention-days` for each artifact.

## 14. Exam cues

- "PR validation in Azure Repos" → **build validation branch policy**.
- "Stop developers from removing approvals" → checks on the **environment**, not YAML.
- "All pipelines must run a security scan" → `extends` template + **Required template** check.
- "Jobs wait although agents are idle" → not enough **parallel jobs**.
- "Build needs a private database, no VM maintenance" → **Managed DevOps Pools** with a VNet.
- "Only the newest run should deploy" → **exclusive lock** with `runLatest`.
- "Fail the pipeline if response time is too high" → Azure Load Testing **failure criteria**.

## 15. Check yourself

1. Why does `$(myVar)` not work inside `${{ if }}`?
2. A job must run even when tests fail, to publish results. Which condition?
3. What is the difference between a cache and an artifact?
4. Why keep the quality gate deterministic when an agent is involved?

<details><summary>Answers</summary>

1. `${{ }}` is evaluated at compile time, when run-time variables have no value yet.
2. `succeededOrFailed()`. (`always()` also runs after cancellation.)
3. A cache is an optional speed-up; an artifact is an output you rely on.
4. The same input must give the same decision, it must be auditable, and it must not be possible to talk it into passing.
</details>

## Sources

- [Azure Pipelines documentation](https://learn.microsoft.com/en-us/azure/devops/pipelines/)
- [Approvals and checks](https://learn.microsoft.com/en-us/azure/devops/pipelines/process/approvals)
- [Microsoft-hosted agents](https://learn.microsoft.com/en-us/azure/devops/pipelines/agents/hosted)
- [Parallel jobs](https://learn.microsoft.com/en-us/azure/devops/pipelines/licensing/concurrent-jobs)
- [Managed DevOps Pools](https://learn.microsoft.com/en-us/azure/devops/managed-devops-pools/overview)
- [Flaky test management](https://learn.microsoft.com/en-us/azure/devops/pipelines/test/flaky-test-management)
- [Retention policies](https://learn.microsoft.com/en-us/azure/devops/pipelines/policies/retention)
