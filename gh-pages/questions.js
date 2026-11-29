/*
 * AZ-401 self-assessment question bank.
 *
 * All questions are original practice questions written against the public
 * AZ-401 study guide. They are NOT real exam questions.
 *
 * Fields
 *   id      unique, never reuse (saved progress refers to it)
 *   domain  key of DOMAINS
 *   type    "single" | "multi" | "order"
 *   q       question text (`backticks` render as inline code)
 *   code    optional code block shown under the question
 *   options answer choices; for "order" list them in the CORRECT order
 *   answer  indexes of the correct options (omit for "order")
 *   why     explanation
 *   ref     documentation link
 *
 * Choices are shuffled in the browser, so their position here does not matter.
 */
const DOMAINS = {
  process: { name: "Processes and communications", weight: "15–20%" },
  source: { name: "Source control strategy", weight: "10–15%" },
  pipelines: { name: "Build and release pipelines", weight: "35–40%" },
  security: { name: "Security and compliance", weight: "15–20%" },
  monitor: { name: "Instrumentation strategy", weight: "15–20%" }
};

const QUESTIONS = [
  /* ------------------------------------------------ Processes and communications (11) */
  {
    id: "p01", domain: "process", type: "single",
    q: "Management wants a dashboard widget that shows how long it takes from the moment a work item is **created** until it is completed. What should you add?",
    options: ["Lead Time widget", "Cycle Time widget", "Velocity widget", "Sprint Burndown widget"],
    answer: [0],
    why: "Lead time is measured from work item creation to completion. Cycle time starts later, when work on the item actually begins. Velocity and burndown measure sprint throughput and remaining work.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/report/dashboards/cycle-time-and-lead-time?view=azure-devops"
  },
  {
    id: "p02", domain: "process", type: "single",
    q: "A GitHub repository is connected to Azure Boards. A pull request that targets the default branch must link to Azure Boards work item 482 and move it forward automatically when merged. What should the developer do?",
    options: [
      "Add `Fixes AB#482` to the pull request description",
      "Add `Fixes #482` to the pull request description",
      "Add `AB#482` in a comment on the pull request",
      "Add `Fixes AB#482` only to the pull request title"
    ],
    answer: [0],
    why: "`AB#{ID}` links to Azure Boards, and a keyword such as `Fixes` applies a state transition on merge to the default branch. `#482` refers to a GitHub issue. `AB#` in a pull request title or comment does not create the work item link.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/boards/github/link-to-from-github?view=azure-devops"
  },
  {
    id: "p03", domain: "process", type: "single",
    q: "A merged pull request description contains `Fixes AB#123, AB#124, AB#126`. The repository is connected to Azure Boards. What happens?",
    options: [
      "All three work items are linked, but only 123 is transitioned",
      "All three work items are linked and all three are transitioned",
      "Only work item 123 is linked and transitioned",
      "All three work items are linked and none is transitioned"
    ],
    answer: [0],
    why: "Each `AB#` mention creates a link, but the keyword applies only to the reference that follows it. To transition all of them, repeat the keyword: `Fixes AB#123, Fixes AB#124, Fixes AB#126`.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/boards/github/link-to-from-github?view=azure-devops"
  },
  {
    id: "p04", domain: "process", type: "single",
    q: "Your Azure DevOps Services organization is a standalone Microsoft account (MSA) organization that is not backed by a Microsoft Entra tenant. Without changing the organization, you need GitHub Copilot to query work items through MCP. What should you use?",
    options: [
      "The local Azure DevOps MCP Server",
      "The remote Azure DevOps MCP Server",
      "An Azure DevOps service hook that posts to GitHub Copilot",
      "The GitHub MCP Server in read-only mode"
    ],
    answer: [0],
    why: "The remote Azure DevOps MCP Server authenticates with Microsoft Entra ID and does not support standalone MSA organizations. The local server runs on your machine and remains available for this case.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/mcp-server/mcp-server-overview?view=azure-devops"
  },
  {
    id: "p05", domain: "process", type: "multi",
    q: "You connect an agent to the **remote** GitHub MCP Server. It may use only repository and issue tools, and it must not be able to change anything. Which **two** settings should you apply?",
    options: [
      "Send the header `X-MCP-Toolsets: repos,issues`",
      "Send the header `X-MCP-Readonly: true`",
      "Add `Do not modify anything` to the agent's prompt",
      "Add a branch protection rule on the default branch",
      "Send the header `X-MCP-Toolsets: all`"
    ],
    answer: [0, 1],
    why: "The toolsets header limits which tool groups are exposed, and the read-only header removes write tools. A prompt instruction is not an enforcement control, and branch protection does not stop writes to issues or other resources.",
    ref: "https://github.com/github/github-mcp-server/blob/main/docs/remote-server.md"
  },
  {
    id: "p06", domain: "process", type: "single",
    q: "You want to add a reusable **agent skill** to a repository so that GitHub Copilot can load it when relevant. Which should you create?",
    options: [
      "`.github/skills/release-notes/SKILL.md` with `name` and `description` frontmatter",
      "`.github/workflows/release-notes.skill.yml` with an `on: copilot` trigger and a `steps` list",
      "`.github/copilot-instructions.md` with a `skills:` list",
      "`.github/agents/release-notes.skill` as a JSON file"
    ],
    answer: [0],
    why: "A project skill lives in its own directory (for example under `.github/skills/`) and must contain a file named `SKILL.md`. The `name` and `description` frontmatter fields are required.",
    ref: "https://docs.github.com/en/copilot/concepts/agents/about-agent-skills"
  },
  {
    id: "p07", domain: "process", type: "single",
    q: "GitHub Copilot cloud agent must follow extra conventions **only** when it works on files under `tests/`. What should you configure?",
    options: [
      "A file such as `.github/instructions/tests.instructions.md` with an `applyTo` glob in its frontmatter",
      "A section titled `tests/` in `.github/copilot-instructions.md` that lists the extra conventions for that folder",
      "A `CODEOWNERS` entry for `tests/` that names Copilot",
      "A branch ruleset that targets the `tests/` path"
    ],
    answer: [0],
    why: "Path-specific instructions are `*.instructions.md` files in `.github/instructions`, scoped with the `applyTo` frontmatter key. Content in `copilot-instructions.md` applies repository-wide.",
    ref: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions"
  },
  {
    id: "p08", domain: "process", type: "single",
    q: "You create a custom Copilot agent at `.github/agents/reviewer.agent.md`. It should be able to read and search code only. What must you do?",
    options: [
      "List only the required read and search tools in the `tools` frontmatter property",
      "Leave out the `tools` property so the agent receives no tools",
      "State in the prompt body that the agent must only read and search, and must never edit any file",
      "Rename the file to `reviewer.readonly.agent.md`"
    ],
    answer: [0],
    why: "The `tools` property restricts what the agent can use. If it is omitted, the agent gets **all** available tools. Prompt text and file names do not enforce restrictions.",
    ref: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/create-custom-agents"
  },
  {
    id: "p09", domain: "process", type: "single",
    q: "An internal incident system must receive an HTTP callback whenever a bug in an Azure DevOps project is updated. You want a solution that requires no scheduled polling. What should you configure?",
    options: [
      "A Web Hooks service hook subscription for the work item updated event",
      "A scheduled pipeline that runs a work item query every five minutes",
      "A dashboard widget that displays recently updated bugs",
      "A team email notification subscription for bug changes"
    ],
    answer: [0],
    why: "Service hooks push events to external services as they happen. The Web Hooks consumer sends an HTTP POST to your endpoint. The other options either poll or do not call the system.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/service-hooks/services/webhooks?view=azure-devops"
  },
  {
    id: "p10", domain: "process", type: "single",
    q: "In a GitHub repository, the platform team must automatically be requested as reviewers whenever a pull request changes files under `/infra/`. What should you use?",
    options: [
      "A `CODEOWNERS` file entry for `/infra/`",
      "An `AGENTS.md` file inside `/infra/`",
      "A pull request template that mentions the team",
      "A path filter on a GitHub Actions workflow trigger"
    ],
    answer: [0],
    why: "`CODEOWNERS` maps paths to owners, and owners are automatically requested for review when matching files change. A branch rule can additionally require their approval.",
    ref: "https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners"
  },
  {
    id: "p11", domain: "process", type: "multi",
    q: "A business KPI is: *releases must not disrupt customers, and any disruption must be short*. Which **two** delivery metrics measure this most directly?",
    options: [
      "Change failure rate",
      "Time to restore service",
      "Deployment frequency",
      "Lead time for changes",
      "Sprint velocity"
    ],
    answer: [0, 1],
    why: "Change failure rate shows how often releases cause problems. Time to restore service shows how long disruption lasts. Deployment frequency and lead time describe delivery speed, and velocity is a team planning measure.",
    ref: "https://dora.dev/guides/dora-metrics-four-keys/"
  },

  /* ------------------------------------------------ Source control strategy (8) */
  {
    id: "s01", domain: "source", type: "single",
    q: "A team deploys several times a day. They want to avoid long-running branches and merge conflicts, and they hide unfinished work behind feature flags. Which branching strategy fits best?",
    options: ["Trunk-based development", "Git flow", "A long-lived branch per developer", "A release branch for every sprint, merged to main at the end"],
    answer: [0],
    why: "Trunk-based development integrates small changes into the main branch frequently, using very short-lived branches and feature flags. Git flow and long-lived branches delay integration.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/repos/git/git-branching-guidance?view=azure-devops"
  },
  {
    id: "s02", domain: "source", type: "single",
    q: "You are in the middle of uncommitted feature work and must fix a production bug. You want a second working directory that shares the same repository, without stashing or cloning again. Which command should you run?",
    options: [
      "`git worktree add -b hotfix ../hotfix origin/main`",
      "`git checkout --orphan hotfix`",
      "`git submodule add --branch main ../hotfix hotfix`",
      "`git sparse-checkout set hotfix`"
    ],
    answer: [0],
    why: "`git worktree` attaches additional working directories to one repository, so each branch can be checked out in its own folder and your current changes stay untouched.",
    ref: "https://git-scm.com/docs/git-worktree"
  },
  {
    id: "s03", domain: "source", type: "single",
    q: "In Azure Repos, changes must reach `main` only through pull requests, and only after the application builds successfully. What should you configure?",
    options: [
      "A required **Build validation** branch policy on `main`",
      "A CI trigger on `main` that runs after each push",
      "A client-side `pre-push` hook on every developer machine",
      "A lock on the `main` branch"
    ],
    answer: [0],
    why: "When a required branch policy is configured, changes to that branch must go through a pull request, and build validation blocks completion until the build passes. A CI trigger runs too late, hooks can be bypassed, and a lock blocks all updates.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/repos/git/branch-policies?view=azure-devops"
  },
  {
    id: "s04", domain: "source", type: "multi",
    q: "You assign work to GitHub Copilot cloud agent in a protected repository using default settings. Which **two** statements are true?",
    options: [
      "The agent is subject to the repository's branch protections and required checks",
      "The agent cannot approve or merge its own pull request",
      "GitHub Actions workflows always run immediately on the agent's pushes",
      "The agent can push directly to any branch in the repository",
      "The agent can approve its pull request once all checks pass"
    ],
    answer: [0, 1],
    why: "The agent works under branch protections and cannot approve or merge its pull request. It can push only to a single branch, and by default workflows wait until a user with write access approves running them.",
    ref: "https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations"
  },
  {
    id: "s05", domain: "source", type: "order",
    q: "A developer committed an active cloud credential and pushed it several commits ago. Put the remediation steps in the correct order.",
    options: [
      "Revoke or rotate the exposed credential",
      "Rewrite history to remove the secret, for example with `git filter-repo`",
      "Force-push the rewritten branches and tags",
      "Have collaborators re-clone or rebase onto the rewritten history"
    ],
    why: "Treat a pushed secret as compromised: invalidate it first, because rewriting history does not undo exposure. Then clean the history, publish it, and make sure old clones do not reintroduce the removed commits.",
    ref: "https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository"
  },
  {
    id: "s06", domain: "source", type: "single",
    q: "After running `git reset --hard HEAD~3`, you realize you need the three commits back. They were never pushed. What should you do first?",
    options: [
      "Run `git reflog` to find the previous HEAD commit, then create a branch or reset to it",
      "Run `git pull --rebase` to download the commits",
      "Run `git revert HEAD~3..HEAD` to generate new commits that bring the three removed commits back",
      "Run `git clean -fdx` and check out `main` again"
    ],
    answer: [0],
    why: "The reflog records where HEAD pointed earlier, so recently orphaned commits can be recovered. The commits are not on the remote, revert creates a new inverse commit, and clean removes untracked files.",
    ref: "https://git-scm.com/docs/git-reflog"
  },
  {
    id: "s07", domain: "source", type: "single",
    q: "A team wants the same `pre-commit` check to run locally for all developers. Hook scripts must be version controlled with the code. What should you do?",
    options: [
      "Commit the hooks to a folder in the repository and set `core.hooksPath` to it on each clone",
      "Commit the script into `.git/hooks`, because Git clones that folder automatically",
      "Add the script to `.gitattributes` so Git runs it before each commit",
      "Store the script in the repository wiki and link it from the README"
    ],
    answer: [0],
    why: "Files in `.git/hooks` are not versioned or cloned. Keeping hooks in a tracked folder and pointing `core.hooksPath` at it shares them. Because client hooks can be skipped, enforce the same check in CI as well.",
    ref: "https://git-scm.com/docs/githooks"
  },
  {
    id: "s08", domain: "source", type: "single",
    q: "You are moving repositories from Azure DevOps Services to GitHub Enterprise Cloud. You must keep Git history **and** pull request history. Which approach should you choose?",
    options: [
      "Use GitHub Enterprise Importer",
      "Run `git clone --mirror`, then `git push --mirror` to GitHub",
      "Download each repository as a ZIP file and upload it to GitHub",
      "Fork each Azure Repos repository from the GitHub web interface"
    ],
    answer: [0],
    why: "GitHub Enterprise Importer migrates source with commit history and also pull request data. A mirror push copies Git data only, a ZIP loses history, and GitHub cannot fork an Azure Repos repository.",
    ref: "https://docs.github.com/en/migrations/using-github-enterprise-importer/migrating-from-azure-devops-to-github-enterprise-cloud/about-migrations-from-azure-devops-to-github-enterprise-cloud"
  },

  /* ------------------------------------------------ Build and release pipelines (22) */
  {
    id: "b01", domain: "pipelines", type: "single",
    q: "In Azure Artifacts, new package versions must be tested before most teams can consume them. Approved versions should be visible through a stable channel. What should you do?",
    options: [
      "Promote approved versions to the `@Release` view and have consumers connect to that view",
      "Publish untested versions to `@Release`, then demote the ones that fail testing back to `@Local`",
      "Delete untested versions from the feed after each build",
      "Add the feed as an upstream source of itself"
    ],
    answer: [0],
    why: "Views act as release channels. Packages are published to the base feed (`@Local`), validated, and then promoted. You cannot publish directly into another view.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/artifacts/concepts/views?view=azure-devops"
  },
  {
    id: "b02", domain: "pipelines", type: "single",
    q: "Developers use internal NuGet packages and public packages from nuget.org. You want predictable restores, one source in client configuration, and a saved copy of each public package that is used. What should you configure?",
    options: [
      "One Azure Artifacts feed with nuget.org as an upstream source",
      "Two sources in every `nuget.config`: the feed and nuget.org",
      "A pipeline cache that stores the global NuGet packages folder",
      "A script that republishes all of nuget.org into the feed"
    ],
    answer: [0],
    why: "Upstream sources let clients use a single feed, apply a defined search order, and save a copy of packages that are consumed from the public registry. A cache is not a durable package source.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/artifacts/concepts/upstream-sources?view=azure-devops"
  },
  {
    id: "b03", domain: "pipelines", type: "single",
    q: "A library follows Semantic Versioning and the current version is `2.4.7`. You add a new feature that is fully backward compatible. What is the next version?",
    options: ["`2.5.0`", "`3.0.0`", "`2.4.8`", "`2.5.7`"],
    answer: [0],
    why: "A backward-compatible feature increments MINOR and resets PATCH to zero. Breaking changes increment MAJOR, and backward-compatible bug fixes increment PATCH.",
    ref: "https://semver.org/"
  },
  {
    id: "b04", domain: "pipelines", type: "single",
    q: "An Azure Pipelines job must deploy to resources that have only private endpoints in a virtual network. The security team will not allow inbound connections from the internet. What should you use?",
    options: [
      "A self-hosted agent with network access to the virtual network",
      "A standard Microsoft-hosted agent, with the private endpoints opened to all Azure IP ranges",
      "A secure file that contains the virtual network connection string",
      "A manual approval check before the deployment stage"
    ],
    answer: [0],
    why: "A self-hosted agent placed in, or connected to, the network can reach private resources. The agent initiates outbound communication to Azure DevOps, so no inbound internet connection is required.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/agents/agents?view=azure-devops"
  },
  {
    id: "b05", domain: "pipelines", type: "single",
    q: "A YAML pipeline must run for pushes to `main` and any `releases/` branch, but not when a push changes only files under `docs/`. Which trigger is correct?",
    codeOptions: true,
    options: [
      "trigger:\n  branches:\n    include: [ main, releases/* ]\n  paths:\n    exclude: [ docs/* ]",
      "pr:\n  branches:\n    include: [ main, releases/* ]\n  paths:\n    exclude: [ docs/* ]",
      "trigger:\n  branches:\n    exclude: [ main, releases/* ]\n  paths:\n    include: [ docs/* ]",
      "schedules:\n- cron: \"0 * * * *\"\n  branches:\n    include: [ main, releases/* ]"
    ],
    answer: [0],
    why: "`trigger` defines CI (push) triggers and supports branch and path filters. `pr` is for pull request validation of GitHub and Bitbucket repositories, excluding the wanted branches reverses the intent, and a schedule does not react to pushes.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/repos/azure-repos-git?view=azure-devops"
  },
  {
    id: "b06", domain: "pipelines", type: "single",
    q: "A GitHub Actions workflow deploys to production. Only one deployment may run at a time, and a deployment that is already running must **not** be cancelled when a new run starts. What should you add?",
    codeOptions: true,
    options: [
      "concurrency:\n  group: production\n  cancel-in-progress: false",
      "concurrency:\n  group: production\n  cancel-in-progress: true",
      "concurrency:\n  group: production-${{ github.run_id }}\n  cancel-in-progress: false",
      "strategy:\n  max-parallel: 1"
    ],
    answer: [0],
    why: "Runs that share a concurrency group do not run simultaneously. With `cancel-in-progress: false` the active run finishes. A group containing the run ID is unique per run, and `max-parallel` limits only matrix jobs within one run.",
    ref: "https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency"
  },
  {
    id: "b07", domain: "pipelines", type: "single",
    q: "An environment has an **exclusive lock** check. Each pipeline run applies a database migration that is not cumulative, so every queued run must deploy, one after another. What should you set in the YAML?",
    options: ["`lockBehavior: sequential`", "`lockBehavior: runLatest`", "`maxParallel: 1`", "`batch: true`"],
    answer: [0],
    why: "With `sequential`, all runs acquire the lock in turn. The default, `runLatest`, lets only the latest run acquire it. `maxParallel` and `batch` do not control the environment lock.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/process/approvals?view=azure-devops"
  },
  {
    id: "b08", domain: "pipelines", type: "single",
    q: "A pipeline has stages `Build`, `TestApi`, `TestUi`, and `Deploy`. Both test stages must run in parallel after `Build`, and `Deploy` must wait for both. Which configuration achieves this?",
    options: [
      "Both test stages use `dependsOn: Build`, and `Deploy` uses `dependsOn: [TestApi, TestUi]`",
      "List the four stages in order without any `dependsOn` properties",
      "Both test stages use `dependsOn: []`, and `Deploy` uses `dependsOn: TestUi`",
      "`TestUi` uses `dependsOn: TestApi`, and `Deploy` uses `dependsOn: TestUi`"
    ],
    answer: [0],
    why: "This creates a fan-out and fan-in. Without `dependsOn`, stages run sequentially. `dependsOn: []` removes the dependency on Build, and chaining the test stages prevents parallel execution. Parallel execution also needs enough parallel jobs.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/process/stages?view=azure-devops"
  },
  {
    id: "b09", domain: "pipelines", type: "single",
    q: "Any pipeline that uses the production service connection must be built from an approved YAML template. Pipeline authors must not be able to remove this rule by editing their YAML. What should you do?",
    options: [
      "Add a **Required template** check to the production service connection",
      "Ask teams to include the approved template with a `- template:` step",
      "Put the template path in a variable group used by all pipelines",
      "Add a branch policy that requires two reviewers for YAML files"
    ],
    answer: [0],
    why: "Checks are managed by the resource owner outside the pipeline YAML. The Required template check fails pipelines that do not extend from the referenced template.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/process/approvals?view=azure-devops"
  },
  {
    id: "b10", domain: "pipelines", type: "single",
    q: "A release manager must approve before a stage in a multi-stage YAML pipeline deploys to production. What should you do?",
    options: [
      "Add an Approvals check to the `production` environment and target it from a deployment job",
      "Add an `approvals:` list to the stage in the YAML file",
      "Add a pre-deployment approval in a classic release pipeline that copies the YAML",
      "Add a condition that checks whether the person who queued the run is the release manager"
    ],
    answer: [0],
    why: "Approvals for YAML pipelines are checks configured on protected resources such as environments, not declared in YAML. A deployment job that references the environment waits for the check.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/process/approvals?view=azure-devops"
  },
  {
    id: "b11", domain: "pipelines", type: "single",
    q: "You edit the frontmatter of a GitHub Agentic Workflow stored as `.github/workflows/triage.md`. What must you do so GitHub Actions runs the updated configuration?",
    options: [
      "Run `gh aw compile`, then commit the Markdown file and the generated `.lock.yml` file",
      "Rename `triage.md` to `triage.yml` and commit it",
      "Run `gh workflow enable triage.md`",
      "Commit only the Markdown file, because Actions reads the frontmatter directly at run time"
    ],
    answer: [0],
    why: "An agentic workflow is authored in Markdown with YAML frontmatter. `gh aw compile` turns it into a hardened Actions workflow (`.lock.yml`) that Actions runs.",
    ref: "https://github.github.com/gh-aw/introduction/overview/"
  },
  {
    id: "b12", domain: "pipelines", type: "multi",
    q: "A GitHub Agentic Workflow analyzes the repository each day and may create an issue with its findings. You want least privilege. Which **two** should you do?",
    options: [
      "Keep the agent's repository permissions read-only",
      "Declare `create-issue` under `safe-outputs`",
      "Grant `contents: write` so the agent can create issues",
      "Pass an administrator's personal access token to the agent",
      "Instruct the agent in Markdown to use write access responsibly"
    ],
    answer: [0, 1],
    why: "Agentic workflows are read-only by default. Write operations such as creating an issue go through validated `safe-outputs`, so the agent itself does not need write permission.",
    ref: "https://docs.github.com/en/copilot/concepts/agents/about-github-agentic-workflows"
  },
  {
    id: "b13", domain: "pipelines", type: "single",
    q: "A production deployment must not start while there are active Azure Monitor alerts for the application. The gate must be evaluated automatically. What should you use?",
    options: [
      "A **Query Azure Monitor alerts** check on the production environment",
      "A scheduled trigger that deploys only during the night",
      "A dashboard widget that lists active alerts",
      "A `continueOnError: true` setting on the deployment step"
    ],
    answer: [0],
    why: "This dynamic check evaluates alert rules before the stage consumes the environment and holds or fails the stage according to the result.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/process/approvals?view=azure-devops"
  },
  {
    id: "b14", domain: "pipelines", type: "single",
    q: "Some tests sometimes fail and then pass without code changes. You want Azure DevOps to detect and track these tests automatically in pipelines that use the VSTest task. What should you do?",
    options: [
      "Enable flaky test management with system detection and rerun failed tests in the VSTest task",
      "Set `continueOnError: true` on the VSTest task so unstable failures are recorded without failing the run",
      "Delete the unstable tests from the test assembly",
      "Increase the pipeline job timeout"
    ],
    answer: [0],
    why: "With system detection, a test that fails and then passes on rerun is marked flaky and tracked. Ignoring errors or deleting tests hides real quality problems.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/test/flaky-test-management?view=azure-devops"
  },
  {
    id: "b15", domain: "pipelines", type: "single",
    q: "A pipeline runs an Azure Load Testing test. The pipeline must fail automatically when the response time exceeds an agreed threshold. What should you configure?",
    options: [
      "Failure criteria in the load test YAML configuration used by the pipeline task",
      "A manual validation step after the test, in which a tester compares response times with the threshold",
      "An Azure Monitor dashboard pinned to the project wiki",
      "A larger agent pool for the load test stage"
    ],
    answer: [0],
    why: "Test failure criteria define pass or fail thresholds on client or server metrics. When they are not met, the load test fails and so does the pipeline step.",
    ref: "https://learn.microsoft.com/en-us/azure/app-testing/load-testing/how-to-define-test-criteria"
  },
  {
    id: "b16", domain: "pipelines", type: "single",
    q: "A new version of a service must first receive a small share of production traffic. If telemetry stays healthy, the share increases until all users are moved. Which deployment strategy is this?",
    options: ["Canary", "Blue-green", "Recreate", "Rolling update by server count only"],
    answer: [0],
    why: "A canary release exposes a small portion of traffic first and expands progressively based on health signals. Blue-green switches between two complete environments, and recreate replaces the old version all at once.",
    ref: "https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments"
  },
  {
    id: "b17", domain: "pipelines", type: "single",
    q: "An Azure App Service web app must be released with minimal downtime. The new version must be warmed up and verified before users reach it, with a fast rollback path. What should you do?",
    options: [
      "Deploy to a staging deployment slot, validate it, and then swap it with production",
      "Stop the web app, deploy to production, and start it again",
      "Deploy directly to production and keep the previous ZIP file for redeployment",
      "Scale the App Service plan up before deploying to production"
    ],
    answer: [0],
    why: "Slot swap warms up the staged version before routing traffic to it. If a problem appears, you can swap back quickly. The other options expose users to the deployment or slow rollback.",
    ref: "https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots"
  },
  {
    id: "b18", domain: "pipelines", type: "single",
    q: "A completed feature is already deployed. You need to turn it on for a small percentage of users and be able to turn it off immediately without redeploying. What should you use?",
    options: [
      "Azure App Configuration feature flags with a targeting or percentage filter",
      "A pipeline variable that lists the selected users and is read while the application is being built",
      "A Git tag on the commit that contains the feature",
      "A separate release branch for the selected users"
    ],
    answer: [0],
    why: "Runtime feature flags separate release from deployment and can be changed without a new build. Pipeline variables, tags, and branches take effect only through another build or deployment.",
    ref: "https://learn.microsoft.com/en-us/azure/azure-app-configuration/concept-feature-management"
  },
  {
    id: "b19", domain: "pipelines", type: "order",
    q: "In an Azure Pipelines deployment job that uses the `canary` strategy, put these lifecycle hooks in the order in which they run.",
    options: ["`preDeploy`", "`deploy`", "`routeTraffic`", "`postRouteTraffic`"],
    why: "`preDeploy` prepares resources, `deploy` installs the new version, `routeTraffic` sends traffic to it, and `postRouteTraffic` monitors health afterward. `on: success` or `on: failure` steps follow.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/process/deployment-jobs?view=azure-devops"
  },
  {
    id: "b20", domain: "pipelines", type: "single",
    q: "Before deploying a Bicep file to a resource group, a pipeline must show which resources would be created, changed, or deleted, without applying the changes. Which command should it run?",
    options: [
      "`az deployment group what-if`",
      "`az deployment group create`",
      "`az bicep build`",
      "`az group export`"
    ],
    answer: [0],
    why: "The what-if operation predicts changes without making them. `create` deploys, `bicep build` only compiles to ARM JSON, and `group export` describes existing resources.",
    ref: "https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/deploy-what-if"
  },
  {
    id: "b21", domain: "pipelines", type: "single",
    q: "A pipeline on Microsoft-hosted agents spends several minutes downloading the same npm packages in every run. Dependencies change rarely. What should you do?",
    options: [
      "Use the `Cache@2` task with a key based on `package-lock.json` to cache the npm cache folder",
      "Publish `node_modules` as a pipeline artifact after every run and never run install again",
      "Increase the artifact retention period",
      "Split the install command into a separate stage on a new agent"
    ],
    answer: [0],
    why: "Pipeline caching restores files between runs, and keying on the lock file refreshes the cache when dependencies change. Retention settings do not speed up restores, and a new agent starts clean.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/release/caching?view=azure-devops"
  },
  {
    id: "b22", domain: "pipelines", type: "single",
    q: "Most pipeline runs should be deleted by the normal retention policy. The specific run that was released to production must be kept longer for audit purposes. What should you do?",
    options: [
      "Add a retention lease to that pipeline run",
      "Increase retention to the maximum for all pipelines in the organization",
      "Rename the run's build number so cleanup skips it",
      "Cache the run's artifacts with the `Cache@2` task"
    ],
    answer: [0],
    why: "Retention leases protect selected runs from deletion by retention policies. Raising retention globally keeps everything, and caches and build numbers do not provide retention.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/policies/retention?view=azure-devops"
  },

  /* ------------------------------------------------ Security and compliance (10) */
  {
    id: "c01", domain: "security", type: "single",
    q: "Scripts on a self-hosted agent running on a single Azure VM must access Azure resources. You do not want to create, store, or rotate any credential. Which identity should you use?",
    options: [
      "A managed identity assigned to the VM",
      "A service principal with a client secret stored in a pipeline variable",
      "A personal access token belonging to a team lead",
      "A shared user account with a long password"
    ],
    answer: [0],
    why: "Azure manages the credentials of a managed identity, so there is nothing for you to store or rotate. Grant the identity only the Azure roles that it needs.",
    ref: "https://learn.microsoft.com/en-us/entra/identity/managed-identities-azure-resources/overview"
  },
  {
    id: "c02", domain: "security", type: "multi",
    q: "A GitHub Actions workflow must sign in to Azure without any stored secret credential. Which **two** configurations are required?",
    options: [
      "A federated identity credential in Microsoft Entra that trusts the repository's OIDC subject",
      "The `id-token: write` permission for the job",
      "A client secret saved as a GitHub Actions secret",
      "The `contents: write` permission for the job",
      "A personal access token with the `repo` scope"
    ],
    answer: [0, 1],
    why: "With OpenID Connect, Entra trusts tokens issued for a configured subject, and the job needs `id-token: write` to request that token. Azure role assignments are also needed on the target resources. No client secret is stored.",
    ref: "https://docs.github.com/en/actions/reference/security/oidc"
  },
  {
    id: "c03", domain: "security", type: "single",
    q: "An Azure Resource Manager service connection currently uses a service principal secret that expires and must be rotated. You want Azure Pipelines to authenticate without a secret. What should you use?",
    options: [
      "A service connection that uses workload identity federation",
      "A variable group that stores the secret as a secret variable",
      "A secure file that contains the secret",
      "A full-access Azure DevOps personal access token"
    ],
    answer: [0],
    why: "Workload identity federation exchanges a trusted token for access, so there is no secret to store or rotate. The other choices still depend on a long-lived credential.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/library/connect-to-azure?view=azure-devops"
  },
  {
    id: "c04", domain: "security", type: "single",
    q: "A GitHub Actions job checks out code and posts a comment on a pull request by using `GITHUB_TOKEN`. Which permissions block follows least privilege?",
    codeOptions: true,
    options: [
      "permissions:\n  contents: read\n  pull-requests: write",
      "permissions: write-all",
      "permissions:\n  contents: write\n  pull-requests: read",
      "permissions: read-all"
    ],
    answer: [0],
    why: "The job needs to read repository contents and write to pull requests. `write-all` and `contents: write` grant unnecessary access, and read-only permissions cannot post the comment.",
    ref: "https://docs.github.com/en/actions/tutorials/authenticate-with-github_token"
  },
  {
    id: "c05", domain: "security", type: "single",
    q: "An automation service must work across selected repositories in a GitHub organization. It must not depend on any employee's account, and it should use short-lived tokens with fine-grained permissions. What should you use?",
    options: [
      "A GitHub App with installation access tokens",
      "A classic personal access token owned by an administrator",
      "The `GITHUB_TOKEN` from one workflow, copied into the service",
      "An SSH key added to a developer's account"
    ],
    answer: [0],
    why: "A GitHub App has its own identity, is installed on chosen repositories, and issues short-lived installation tokens limited to the app's permissions. `GITHUB_TOKEN` is scoped to a workflow job's repository.",
    ref: "https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/about-authentication-with-a-github-app"
  },
  {
    id: "c06", domain: "security", type: "single",
    q: "An Azure Pipelines script must read a secret variable named `apiKey` as the environment variable `API_KEY`. Which step is recommended?",
    codeOptions: true,
    options: [
      "- bash: ./call-api.sh\n  env:\n    API_KEY: $(apiKey)",
      "- bash: ./call-api.sh",
      "- bash: ./call-api.sh --key $(apiKey)",
      "- bash: |\n    echo $(apiKey) > .env\n    ./call-api.sh"
    ],
    answer: [0],
    why: "Secret variables are not automatically exposed as environment variables, so map them explicitly with `env`. Passing secrets on the command line or writing them to files increases the risk of leaks.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/pipelines/process/set-secret-variables?view=azure-devops"
  },
  {
    id: "c07", domain: "security", type: "single",
    q: "A security review flags this workflow step as vulnerable to script injection. What is the best fix?",
    code: "- name: Show title\n  run: echo \"PR: ${{ github.event.pull_request.title }}\"",
    options: [
      "Assign the title to an environment variable under `env`, then reference the quoted shell variable in `run`",
      "Keep the expression inside `run`, but wrap it in single quotes and then pipe the output through a filter that removes semicolons",
      "Add `continue-on-error: true` to the step",
      "Replace the double quotes around the whole string with backticks"
    ],
    answer: [0],
    why: "The expression is substituted into the script before the shell runs it, so a crafted title can become code. Passing it through an environment variable keeps it as data.",
    ref: "https://docs.github.com/en/actions/reference/security/secure-use"
  },
  {
    id: "c08", domain: "security", type: "single",
    q: "A pipeline's identity must read secret **values** from an Azure Key Vault that uses Azure RBAC. It must not manage secrets or the vault. Which role should you assign?",
    options: ["Key Vault Secrets User", "Key Vault Reader", "Key Vault Secrets Officer", "Key Vault Contributor"],
    answer: [0],
    why: "Key Vault Secrets User can read secret contents. Key Vault Reader reads metadata but not secret values, Secrets Officer can manage secrets, and Key Vault Contributor manages the vault resource.",
    ref: "https://learn.microsoft.com/en-us/azure/key-vault/general/rbac-guide"
  },
  {
    id: "c09", domain: "security", type: "multi",
    q: "Your organization uses the standalone GitHub Advanced Security products for Azure DevOps. Which **two** capabilities require **Code Security** rather than Secret Protection?",
    options: [
      "CodeQL code scanning",
      "Dependency alerts for vulnerable open-source packages",
      "Secret push protection",
      "Secret scanning alerts for credentials in the repository"
    ],
    answer: [0, 1],
    why: "GitHub Code Security for Azure DevOps covers CodeQL and dependency alerts. GitHub Secret Protection for Azure DevOps covers push protection and secret scanning alerts.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/repos/security/configure-github-advanced-security-features?view=azure-devops"
  },
  {
    id: "c10", domain: "security", type: "single",
    q: "A central security team wants to see DevOps security findings and posture for both Azure DevOps and GitHub in Microsoft Defender for Cloud. What should they do first?",
    options: [
      "Create connectors for the Azure DevOps organization and the GitHub organization in Defender for Cloud",
      "Mirror all GitHub repositories into one Azure Repos project and enable Defender for Cloud on the subscription that bills it",
      "Export pipeline logs to a storage account each week",
      "Install a Log Analytics agent in each Git repository"
    ],
    answer: [0],
    why: "Defender for Cloud DevOps security onboards each DevOps environment through a connector, after which it can show findings and recommendations centrally.",
    ref: "https://learn.microsoft.com/en-us/azure/defender-for-cloud/defender-for-devops-introduction"
  },

  /* ------------------------------------------------ Instrumentation strategy (9) */
  {
    id: "m01", domain: "monitor", type: "single",
    q: "In Application Insights Logs, you need the number of **failed** requests per request name during the last 24 hours. Which query is correct?",
    codeOptions: true,
    options: [
      "requests\n| where timestamp > ago(24h)\n| where success == false\n| summarize count() by name",
      "requests\n| summarize count() by name\n| where success == false\n| where timestamp > ago(24h)",
      "requests\n| where timestamp < ago(24h)\n| where success == false\n| summarize count() by name",
      "requests\n| where timestamp > ago(24h)\n| project count() by name\n| where success == false"
    ],
    answer: [0],
    why: "Filter rows first, then aggregate. After `summarize`, the `success` and `timestamp` columns are no longer available. `timestamp < ago(24h)` selects older data, and `project` cannot aggregate.",
    ref: "https://learn.microsoft.com/en-us/kusto/query/summarize-operator"
  },
  {
    id: "m02", domain: "monitor", type: "single",
    q: "A request passes through several services and is sometimes slow. In Application Insights, you need to see the full path of one slow request and how long each dependency call took. What should you use?",
    options: [
      "End-to-end transaction details",
      "A CPU metric chart for one of the services",
      "The Azure activity log",
      "The pipeline pass rate report"
    ],
    answer: [0],
    why: "End-to-end transaction details correlate the telemetry of one operation across components and show the timing of each call. The other views cannot trace an individual request.",
    ref: "https://learn.microsoft.com/en-us/azure/azure-monitor/app/failures-performance-transactions"
  },
  {
    id: "m03", domain: "monitor", type: "single",
    q: "You create an Azure SRE Agent **incident response plan** for production. The agent may investigate, but an administrator must approve Azure infrastructure changes such as restarting an app. What should you do?",
    options: [
      "Set the response plan's run mode to **Review**",
      "Keep the response plan's default run mode",
      "Set the response plan's run mode to **Autonomous**",
      "Add a note to the plan title asking the agent to be careful"
    ],
    answer: [0],
    why: "In Review mode the agent proposes infrastructure actions and waits for approval. Check this setting: run mode is set per response plan, and the documented default for response plans is Autonomous. Agent permissions are a separate control.",
    ref: "https://learn.microsoft.com/en-us/azure/sre-agent/run-modes"
  },
  {
    id: "m04", domain: "monitor", type: "multi",
    q: "Which **two** statements about the Azure Copilot Observability Agent are correct?",
    options: [
      "On-demand chat and investigation can be used without provisioning an Observability Agent resource",
      "Its autonomous operations do not restart resources or change configuration on their own",
      "You must create an Observability Agent resource before you can ask it any question",
      "Autonomous operations automatically restart unhealthy virtual machines",
      "It works only with GitHub Actions logs"
    ],
    answer: [0, 1],
    why: "The resource is needed for autonomous operations, not for on-demand chat and investigation. Autonomous operations correlate alerts and create issues for people to review. Note that autonomous operations were documented as preview when this question was written.",
    ref: "https://learn.microsoft.com/en-us/azure/azure-monitor/aiops/observability-agent-overview"
  },
  {
    id: "m05", domain: "monitor", type: "single",
    q: "You want OpenTelemetry traces and metrics from the GitHub Copilot agent in VS Code. Prompts, responses, and tool arguments must **not** be exported. What should you configure?",
    options: [
      "Enable Copilot OpenTelemetry and leave content capture disabled",
      "Enable Copilot OpenTelemetry and enable content capture",
      "Set content capture to enabled and filter the data out in a dashboard",
      "Nothing, because OpenTelemetry export is always enabled and includes no metadata"
    ],
    answer: [0],
    why: "OpenTelemetry export is off by default and must be enabled. Content capture is a separate setting that is disabled by default. Filtering in a dashboard happens after sensitive content has already been exported.",
    ref: "https://code.visualstudio.com/docs/agents/guides/monitoring-agents"
  },
  {
    id: "m06", domain: "monitor", type: "single",
    q: "A reviewer wants to understand which tools GitHub Copilot cloud agent used and how it reached the changes in its pull request. Where should the reviewer look?",
    options: [
      "The agent session log",
      "The repository's traffic graph",
      "The dependency graph",
      "The Git reflog on the reviewer's computer"
    ],
    answer: [0],
    why: "Session logs show the agent's reasoning and the tools it used. You can open sessions from the agents panel, and the agent's commit messages link to the session logs.",
    ref: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/manage-and-track-agents"
  },
  {
    id: "m07", domain: "monitor", type: "single",
    q: "You need to collect guest operating system performance counters, such as free disk space, from Azure VMs into a Log Analytics workspace. What should you configure?",
    options: [
      "Azure Monitor Agent with a data collection rule",
      "Only the Azure activity log",
      "An Application Insights availability test",
      "A service health alert"
    ],
    answer: [0],
    why: "Azure Monitor Agent collects guest data as defined by data collection rules. Activity logs record control-plane operations, availability tests check endpoints, and service health reports Azure platform events.",
    ref: "https://learn.microsoft.com/en-us/azure/azure-monitor/agents/azure-monitor-agent-overview"
  },
  {
    id: "m08", domain: "monitor", type: "single",
    q: "A team wants an email only when a build of the `main` branch **fails** in Azure Pipelines. What should you configure?",
    options: [
      "A team notification subscription for completed builds, filtered to failed status and the `main` branch",
      "A project dashboard with a build history widget for `main`, set to refresh automatically and shared with the whole team",
      "A personal access token with build read permission",
      "A branch policy that requires a minimum number of reviewers"
    ],
    answer: [0],
    why: "Notification subscriptions send messages when events match filter criteria. A dashboard requires someone to look at it, and tokens and reviewer policies do not send failure alerts.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/organizations/notifications/manage-team-group-global-organization-notifications?view=azure-devops"
  },
  {
    id: "m09", domain: "monitor", type: "single",
    q: "A Kanban team suspects that work is piling up in the **Testing** column. They need to see how the number of items in each state changes over time. Which chart should they use?",
    options: ["Cumulative flow diagram", "Sprint capacity chart", "Pipeline duration report", "Code coverage report"],
    answer: [0],
    why: "A cumulative flow diagram plots the count of items in each state over time. A widening band highlights work in progress that is accumulating and a likely bottleneck.",
    ref: "https://learn.microsoft.com/en-us/azure/devops/report/dashboards/cumulative-flow?view=azure-devops"
  }
];

/* Allows the bank to be validated with Node; ignored by the browser. */
if (typeof module !== "undefined") module.exports = { DOMAINS, QUESTIONS };
