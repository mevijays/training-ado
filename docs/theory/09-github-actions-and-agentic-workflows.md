# Module 9 theory: GitHub Actions and GitHub Agentic Workflows

**Exam area:** Design and implement build and release pipelines (35–40%)
**Practice this:** [Module 9 labs](../labs/09-github-actions-and-agentic-workflows.md)

## 1. Workflows and syntax

A workflow is a YAML file in `.github/workflows/`. An **event** starts it, **jobs** run on **runners**, and each job has **steps** that either run a command (`run`) or use an action (`uses`).

```yaml
name: CI                          # shown in the Actions tab
on:
  pull_request:
    branches: [main]
permissions:
  contents: read                  # least privilege for GITHUB_TOKEN
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true        # a newer push cancels the older run
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - run: npm ci && npm test
```

| Key | Meaning |
| --- | --- |
| `on` | Events, with filters for branches, tags, paths |
| `env` | Variables at workflow, job or step level |
| `needs` | Job order; also gives access to that job's outputs |
| `if` | Condition: `if: github.ref == 'refs/heads/main'` |
| `strategy.matrix` | Run a job for several combinations |
| `concurrency` | Limit parallel runs in a group |
| `defaults` | Default shell and folder |
| `services` | Containers beside the job, such as a database |
| `environment` | Applies protection rules and environment secrets |

**Contexts** give data: `github`, `env`, `vars`, `secrets`, `needs`, `matrix`, `inputs`, `runner`. Status functions: `success()`, `failure()`, `always()`, `cancelled()`.

Pass data: a step writes `name=value` to `$GITHUB_OUTPUT`; the job lists it under `outputs`; the next job reads `needs.<job>.outputs.<name>`. Write a report to `$GITHUB_STEP_SUMMARY`.

### Events to know

| Event | Note |
| --- | --- |
| `push`, `pull_request` | Fork PRs get a read-only token and no secrets |
| `workflow_dispatch` | Manual, with typed inputs |
| `schedule` | Cron in UTC, on the default branch; can be delayed at busy times |
| `workflow_call` | Makes the workflow reusable |
| `workflow_run` | After another workflow |
| `issues`, `issue_comment`, `label`, `release` | Repository automation |
| `pull_request_target` | Has secrets. Dangerous with untrusted code |

An event caused by `GITHUB_TOKEN` does **not** start another workflow (except `workflow_dispatch` and `repository_dispatch`). This prevents endless loops. Use a GitHub App token when you do need it.

## 2. Runners

| Runner | Description |
| --- | --- |
| Standard GitHub-hosted | New VM per job; Linux, Windows, macOS. Free for public repositories |
| Larger runners | More CPU, GPU, static IP, Azure private networking. Paid; needs Team or Enterprise |
| Self-hosted | Your machine; you patch it |
| **Actions Runner Controller (ARC)** | Runner scale sets on Kubernetes that grow and shrink; ephemeral |

Self-hosted runners are registered at repository, organization or enterprise level, chosen with **labels** or **runner groups**. A group limits which repositories may use its runners.

Do not attach self-hosted runners to public repositories. Use `--ephemeral` so each runner does one job and is then removed.

## 3. Secrets and environment approvals

| Level | Scope |
| --- | --- |
| Organization secret | Selected repositories |
| Repository secret | All workflows of the repository |
| Environment secret | Only jobs that use the environment, **after** its protection rules pass |

- Variables (`vars`) are for non-sensitive values, secrets are encrypted and masked.
- If names are equal, environment wins over repository, and repository over organization.
- Never build a command from untrusted input: `run: echo "${{ github.event.issue.title }}"` allows **script injection**. Pass it with `env:` and use `"$TITLE"`.
- Prefer OIDC over stored cloud secrets (Module 10).

**Approvals** come from the environment: required reviewers, prevent self-review, wait timer, and allowed branches and tags.

## 4. Reusable workflows and actions

| | Reusable workflow | Composite action | JavaScript / Docker action |
| --- | --- | --- | --- |
| Contains | Whole jobs | Steps | Code or container |
| Called at | Job level: `jobs.x.uses` | Step level: `steps.uses` | Step level |
| Can use secrets | Yes, `secrets:` or `inherit` | Only through inputs | Through inputs |
| Own runner | Yes | No, uses the caller's | No |
| Shown in the log | As separate jobs | As one step | As one step |
| Use for | Standard pipeline for many repositories | Repeated setup steps | Special logic |

**Version pinning:** a tag such as `@v7` can be moved by its owner; a full commit SHA cannot. Pin **third-party** actions to a SHA and let Dependabot update them. Organizations can enforce this by policy.

`GITHUB_TOKEN` permissions cannot be raised in a called workflow, only kept or reduced.

## 5. GitHub Agentic Workflows

GitHub Agentic Workflows (`gh aw`) let you describe automation in **natural language Markdown**. A coding agent executes it inside GitHub Actions, within strict limits.

| | Normal workflow | Agentic workflow |
| --- | --- | --- |
| Written in | YAML steps | Markdown instructions + YAML frontmatter |
| Behaviour | Deterministic | Reasoning; output may vary |
| Good at | Build, test, deploy | Triage, summarise, investigate, suggest |
| Cost | Runner minutes | Runner minutes + AI usage |

**Rule:** if exact rules can describe the task, use normal YAML. Use an agent when it needs **interpretation**. Agentic workflows complement CI/CD; they do not replace it.

### Parts of a workflow

```markdown
---
on:
  issues:
    types: [opened]
permissions:
  contents: read
  issues: read
tools:
  github:
    toolsets: [issues]
safe-outputs:
  add-labels:
    allowed: [bug, enhancement, question]
  add-comment:
    max: 1
timeout-minutes: 10
---

# Issue triage

Read the new issue. Choose one label. If steps to reproduce are missing, ask for them politely.
```

| Part | Purpose |
| --- | --- |
| Frontmatter `on` | Trigger, including friendly schedules such as `daily` |
| `permissions` | **Read-only** for the agent |
| `engine` | AI engine: `copilot` (default), `claude`, `codex` and others |
| `tools` | What the agent may use |
| `network` | Allowed domains |
| `safe-outputs` | The only writes allowed, with limits |
| Markdown body | Instructions |

### Life cycle

```mermaid
flowchart LR
  MD[triage.md] -- gh aw compile --> L[triage.lock.yml] -- commit both --> A[GitHub Actions]
  A --> AG[Agent job: read-only, sandbox, firewall] --> TD[Threat detection] --> SO[Safe-output job: writes]
```

You edit the `.md`; the compiler creates a `.lock.yml`, which is what Actions runs. Commit **both**. If you change the frontmatter, compile again.

### Security design

1. The agent has a **read-only** token.
2. It runs in a container behind a **firewall**.
3. It cannot write directly. It *requests* a safe output.
4. **Threat detection** checks the request.
5. A **separate job** with a small permission set performs the write.

So even if a malicious issue manipulates the agent, the damage is limited to, for example, one wrong label.

### Designing agentic workflows

| Decision | Guidance |
| --- | --- |
| Task | Narrow, frequent, easy to check, low risk if wrong |
| Trigger | Least frequent that works; beware of events from anyone |
| Permissions | Read only what it needs |
| Outputs | Prefer comments, labels, draft PRs. Set `max` and `allowed` |
| Instructions | Goal, steps, output format, when to do nothing |
| Limits | `timeout-minutes`, `max-turns`, budget |
| Review | A person merges |

Patterns: **issue triage**, **CI failure investigation**, **documentation upkeep**, **daily status report**, **dependency review**, **test improvement**.

Track quality: how often do people accept the output? If acceptance is low, improve the instructions or remove the workflow.

## 6. Exam cues

- "Standard build for 50 repositories" → **reusable workflow**. "Repeat three setup steps" → **composite action**.
- "Secret must be available only after approval" → **environment secret** with required reviewers.
- "Scale runners on Kubernetes" → **ARC**.
- "Agent may label issues but nothing else" → `safe-outputs: add-labels` with `allowed`.
- "The .md was changed but nothing happened" → recompile and commit the `.lock.yml`.
- "Cancel outdated runs for a PR" → `concurrency` with `cancel-in-progress`.
- "Supply-chain protection for actions" → pin to the **commit SHA**.

## 7. Check yourself

1. Why does a commit pushed with `GITHUB_TOKEN` not start CI?
2. How is a reusable workflow different from a composite action?
3. Why is the agent's token read-only even though the workflow can add a comment?
4. Give a task that should *not* be an agentic workflow.

<details><summary>Answers</summary>

1. GitHub blocks it to prevent recursive runs. Use a GitHub App token.
2. A reusable workflow contains jobs and is called at job level; a composite action contains steps and is called at step level.
3. The write is done by a separate safe-output job after validation, so a manipulated agent has no direct write access.
4. A production deployment or a test gate: both must be deterministic.
</details>

## Sources

- [Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
- [Secure use reference](https://docs.github.com/en/actions/reference/security/secure-use)
- [About GitHub Agentic Workflows](https://docs.github.com/en/copilot/concepts/agents/about-github-agentic-workflows)
- [gh-aw documentation](https://github.github.com/gh-aw/)
- [Actions Runner Controller](https://docs.github.com/en/actions/concepts/runners/actions-runner-controller)
