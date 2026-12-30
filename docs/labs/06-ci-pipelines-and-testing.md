# Module 6 labs: CI pipelines and testing

**Theory:** [Module 6](../theory/06-ci-pipelines-and-testing.md) · **Before you start:** [Lab 0](00-setup.md), including [hosted agents](00-setup.md#05-turn-on-hosted-agents)

| Lab | Topic |
| --- | --- |
| 6.1 | A build pipeline: build, test, package |
| 6.2 | Triggers |
| 6.3 | Job order, parallelism and multi-stage |
| 6.4 | Variables, parameters and variable groups |
| 6.5 | Step, job and variable templates |
| 6.6 | `extends` templates |
| 6.7 | Task groups in classic pipelines |
| 6.8 | Environments, approvals and checks |
| 6.9 | Run your own agent |
| 6.10 | Managed DevOps Pools 💰 and choosing agents |
| 6.11 | The same CI in GitHub Actions; Azure Pipelines for GitHub |
| 6.12 | Local, unit and integration tests |
| 6.13 | Code coverage |
| 6.14 | Load tests and Azure Load Testing 💰 |
| 6.15 | Quality gates |
| 6.16 | 🤖 Pipelines, tests and gates with Copilot and MCP |
| 6.17 | Pipeline health and flaky tests |
| 6.18 | Optimize time and cost |
| 6.19 | Retention |

Save each file in `~/az401-app`, commit, push, and create the pipeline as shown in [Lab 0.7](00-setup.md#07-how-to-use-pipeline-files). If the policies of [Lab 2.7](02-version-control-with-git.md#lab-27-branch-policies-in-azure-repos) are active, use a branch and a pull request.

A longer series on YAML basics is in [session/](../../session/README.MD).

## Lab 6.1 A build pipeline: build, test, package

```yaml
# file: pipelines/java-ci.yml
trigger:
  branches:
    include: [main]
  paths:
    include: [java-api]

pool:
  vmImage: ubuntu-latest

variables:
  buildVersion: 1.0.$(Build.BuildId)

steps:
  - task: Maven@4
    displayName: Build, test and package
    inputs:
      mavenPomFile: java-api/pom.xml
      goals: verify
      options: -B -Drevision=$(buildVersion)
      publishJUnitResults: true
      testResultsFiles: '**/surefire-reports/TEST-*.xml'
      javaHomeOption: JDKVersion
      jdkVersionOption: '1.17'

  - task: CopyFiles@2
    displayName: Collect the package
    inputs:
      SourceFolder: java-api/target
      Contents: app.jar
      TargetFolder: $(Build.ArtifactStagingDirectory)

  - publish: $(Build.ArtifactStagingDirectory)
    artifact: java-api
```

**Expected result:** the *Tests* tab shows 4 passed tests, and *Artifacts* contains `java-api/app.jar`.

**Try:**

1. Open the log of the Maven task. Find the four parts: compile, test, package, coverage check.
2. Find `Build.SourceVersion` in the *Initialize job* log or print it with `script: env | sort`.
3. Break a test and look at **Tests → Failed**.

## Lab 6.2 Triggers

```yaml
# file: pipelines/triggers.yml
name: triggers-$(Date:yyyyMMdd)$(Rev:.r)

trigger:
  batch: true
  branches:
    include: [main, release/*]
    exclude: [release/old/*]
  paths:
    include: [node-api]
    exclude: ['**/*.md']

schedules:
  - cron: '30 1 * * 1-5'        # 01:30 UTC = 07:00 in India
    displayName: Weekday morning
    branches:
      include: [main]
    always: false               # run only if the code changed

resources:
  pipelines:
    - pipeline: upstream        # alias
      source: lab-first         # name of the other pipeline
      trigger:
        branches:
          include: [main]

pool:
  vmImage: ubuntu-latest

steps:
  - checkout: none
  - script: |
      echo "Reason:  $(Build.Reason)"
      echo "Branch:  $(Build.SourceBranch)"
      echo "Started by pipeline: $(Resources.TriggeringAlias)"
    displayName: Why did I start?
```

Create it as `lab-triggers` and fill in the table:

| Do this | Does it run? | `Build.Reason` |
| --- | --- | --- |
| Push a change in `node-api/src` | | |
| Push a change in `node-api/README.md` only | | |
| Push with `[skip ci]` in the message | | |
| Run `lab-first` on `main` | | |
| Select **Run pipeline** | | |

<details><summary>Answers</summary>Yes, <code>BatchedCI</code>; no; no; yes, <code>ResourceTrigger</code>; yes, <code>Manual</code>.</details>

**Pull requests:** in Azure Repos the `pr:` keyword does nothing. The [build validation policy](02-version-control-with-git.md#lab-27-branch-policies-in-azure-repos) starts the run, and the reason is `PullRequest`.

**If a trigger does not work:** open the pipeline → **⋯ → Triggers** and look for *Override the YAML trigger*. Also check that the YAML file is on the branch that you pushed. *Scheduled runs* in the same menu shows the next start times.

## Lab 6.3 Job order, parallelism and multi-stage

```yaml
# file: pipelines/order.yml
trigger: none

pool:
  vmImage: ubuntu-latest

stages:
  - stage: Build
    jobs:
      - job: Version
        steps:
          - checkout: none
          - script: echo "##vso[task.setvariable variable=number;isOutput=true]1.0.$(Build.BuildId)"
            name: calc

      - job: Test
        dependsOn: Version
        strategy:
          maxParallel: 2
          matrix:
            node22: { nodeVersion: '22.x' }
            node24: { nodeVersion: '24.x' }
        variables:
          appVersion: $[ dependencies.Version.outputs['calc.number'] ]
        steps:
          - task: UseNode@1
            inputs:
              version: $(nodeVersion)
          - script: npm ci && npm test
            workingDirectory: node-api
            displayName: Test $(appVersion) on Node $(nodeVersion)

  # These two do not depend on each other, so they run side by side.
  - stage: Scan
    dependsOn: Build
    jobs:
      - job: Audit
        steps:
          - script: npm audit --omit=dev --audit-level=high
            workingDirectory: node-api

  - stage: Docs
    dependsOn: Build
    jobs:
      - job: Check
        steps:
          - script: test -s AGENTS.md || echo "##vso[task.logissue type=warning]AGENTS.md is missing"

  - stage: Release
    dependsOn: [Build, Scan, Docs]
    condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
    variables:
      appVersion: $[ stageDependencies.Build.Version.outputs['calc.number'] ]
    jobs:
      - job: Publish
        steps:
          - checkout: none
          - script: echo "Releasing $(appVersion)"

  - stage: Notify
    dependsOn: Release
    condition: failed()
    jobs:
      - job: Tell
        pool: server
        steps:
          - task: Delay@1
            inputs:
              delayForMinutes: '0'
```

**Before you run it,** draw the order on paper. Then compare with the run page.

1. Run it on `main`, then on another branch. *Release* is skipped on the other branch.
2. **How many parallel jobs do you have?** With one, the matrix runs one after the other. That is a licence limit, not a mistake.
3. Remove `dependsOn: Build` from *Docs*. What changes? Without the key it depends on the stage before it (*Scan*). Now try `dependsOn: []`.
4. **Manual stage:** add `trigger: manual` to *Release*. The stage waits until you select **Run stage**.
5. **Protected stage:** add `isSkippable: false` to *Scan*, then start a run and select **Stages to run**. *Scan* cannot be deselected.
6. Change the condition of *Release* to only `eq(variables['Build.SourceBranch'], 'refs/heads/main')` and break a test. *Release* now runs **after a failure**, because your condition replaced `succeeded()`. Undo it.

## Lab 6.4 Variables, parameters and variable groups

1. Create a group with a normal and a secret value. The secret is only a demonstration value:

   ```bash
   GROUP=$(az pipelines variable-group create --name lab-settings --variables apiUrl=https://test.example.com --query id -o tsv) && az pipelines variable-group variable create --group-id $GROUP --name apiKey --secret true --value demo-value-123 --query apiKey.isSecret
   ```

2. ```yaml
   # file: pipelines/variables.yml
   trigger: none

   parameters:
     - name: environment
       displayName: Environment
       type: string
       default: dev
       values: [dev, test, prod]
     - name: runSlowTests
       type: boolean
       default: false
     - name: regions
       type: object
       default: [centralindia, southindia]

   variables:
     - group: lab-settings
     - name: greeting
       value: hello
     - ${{ if eq(parameters.environment, 'prod') }}:
         - name: replicas
           value: 3
     - ${{ else }}:
         - name: replicas
           value: 1

   pool:
     vmImage: ubuntu-latest

   steps:
     - checkout: none

     - script: |
         echo "Environment ${{ parameters.environment }}, replicas $(replicas), URL $(apiUrl)"
         echo "##vso[task.setvariable variable=greeting]changed"
       displayName: Compile time and run time

     - script: |
         echo "compile time: ${{ variables.greeting }}"
         echo "run time:     $(greeting)"
       displayName: Two moments, two values

     - ${{ if eq(parameters.runSlowTests, true) }}:
         - script: echo "Slow tests"
           displayName: Slow tests

     - ${{ each region in parameters.regions }}:
         - script: echo "Checking ${{ region }}"
           displayName: Check ${{ region }}

     - script: |
         echo "Direct use is masked: $(apiKey)"
         echo "Without env the script does not see it: [${APIKEY:-empty}]"
         echo "With env the length is ${#MAPPED_KEY}"
       displayName: Secrets
       env:
         MAPPED_KEY: $(apiKey)
   ```

3. Run it twice: with *dev*, then with *prod* and slow tests. Compare the **list of steps**. The structure itself has changed, which is only possible at compile time.
4. **Expected result** for *Two moments*: `compile time: hello`, `run time: changed`.
5. The group needs permission the first time: **View → Permit**.
6. Try the value `staging` through the API: `az pipelines run --name lab-variables --parameters environment=staging`. It is refused, because parameters are validated. Variables are not.

## Lab 6.5 Step, job and variable templates

```yaml
# file: templates/node-test.yml
parameters:
  - name: workingDirectory
    type: string
  - name: nodeVersion
    type: string
    default: '24.x'

steps:
  - task: UseNode@1
    inputs:
      version: ${{ parameters.nodeVersion }}
  - script: npm ci
    displayName: Install
    workingDirectory: ${{ parameters.workingDirectory }}
  - script: npm run test:ci
    displayName: Test
    workingDirectory: ${{ parameters.workingDirectory }}
  - task: PublishTestResults@2
    condition: succeededOrFailed()
    inputs:
      testResultsFormat: JUnit
      testResultsFiles: ${{ parameters.workingDirectory }}/test-results/junit.xml
      testRunTitle: ${{ parameters.workingDirectory }}
      failTaskOnMissingResultsFile: true
```

```yaml
# file: templates/common-variables.yml
variables:
  companyName: Contoso
  artifactName: site
```

```yaml
# file: pipelines/with-templates.yml
trigger: none

pool:
  vmImage: ubuntu-latest

variables:
  - template: ../templates/common-variables.yml

jobs:
  - job: Api
    steps:
      - template: ../templates/node-test.yml
        parameters:
          workingDirectory: node-api

  - job: Web
    steps:
      - template: ../templates/node-test.yml
        parameters:
          workingDirectory: react-web
      - script: npm run build
        workingDirectory: react-web
      - publish: react-web/dist
        artifact: $(artifactName)
```

**Try:**

1. In the pipeline editor open **⋯ → Download full YAML** (or use the preview script). The templates are expanded.
2. Leave out `workingDirectory`. The error comes **before** the run starts.
3. **Share between repositories.** Put `templates/` in its own repository `pipeline-templates`, add the tag `v1`, and reference it:

   ```text
   resources:
     repositories:
       - repository: shared
         type: git
         name: az401-labs/pipeline-templates
         ref: refs/tags/v1

   steps:
     - template: node-test.yml@shared
   ```

   Why a tag and not `main`? A change in the templates would otherwise reach all pipelines at once.

## Lab 6.6 `extends` templates

**Goal:** a pipeline that cannot leave out the security step.

```yaml
# file: templates/secure-pipeline.yml
parameters:
  - name: buildSteps
    type: stepList
    default: []

stages:
  - stage: Secure
    displayName: Company checks
    jobs:
      - job: Checks
        pool:
          vmImage: ubuntu-latest
        steps:
          - script: |
              if grep -rnE 'AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY' --include='*' . --exclude-dir=.git --exclude-dir=.githooks --exclude-dir=templates; then
                echo "##vso[task.logissue type=error]Possible secret found"
                exit 1
              fi
            displayName: Required secret check

  - stage: Build
    dependsOn: Secure
    jobs:
      - job: Build
        pool:
          vmImage: ubuntu-latest
        steps:
          - ${{ each step in parameters.buildSteps }}:
              - ${{ if or(startsWith(step.task, 'PowerShell'), startsWith(step.task, 'AzurePowerShell')) }}:
                  - '${{ step.task }} is not allowed by the company template': error
              - ${{ else }}:
                  - ${{ step }}
```

```yaml
# file: pipelines/secure.yml
trigger: none

extends:
  template: ../templates/secure-pipeline.yml
  parameters:
    buildSteps:
      - script: npm ci && npm test
        workingDirectory: node-api
        displayName: Test
```

1. Run it. *Company checks* appears although `secure.yml` does not mention it.
2. Add a `- task: PowerShell@2` step. The pipeline does not compile, and the message contains your text.
3. **Enforce it.** Environments → `trace-production` → **Approvals and checks → Required template**: type *Azure Repos*, repository `az401-labs/az401-app`, ref `refs/heads/main`, path `templates/secure-pipeline.yml`.
4. Run `lab-trace` from [Lab 3.9](03-azure-boards.md#lab-39-traceability-plan-build-deploy-operate). It does not extend the template, so the production stage is refused. Remove the check afterwards.

## Lab 6.7 Task groups in classic pipelines

New work should use YAML, but you must recognise the classic way.

1. If *New pipeline → Use the classic editor* is missing, check **Project settings → Pipelines → Settings → Disable creation of classic build pipelines**. Many organizations keep it on for good reason.
2. Create a classic build for `az401-app` with two *Command line* tasks: `npm ci` and `npm test`, working directory `node-api`.
3. Select both tasks (`Ctrl`/`Cmd` + click) → right-click → **Create task group**. Turn the working directory into a parameter `$(workingDirectory)`.
4. **Pipelines → Task groups**: edit it, save it as a **draft**, test, and **publish** version 2.
5. Select **View YAML** in the classic pipeline, or export it. The task group becomes separate steps. Put them in a step template like the one in Lab 6.5.

| | Task group | YAML template |
| --- | --- | --- |
| Works in YAML pipelines | No | Yes |
| Reviewed by pull request | No | Yes |
| Contains jobs and stages | No | Yes |

## Lab 6.8 Environments, approvals and checks

1. Create the pipeline:

   ```yaml
   # file: pipelines/approvals.yml
   trigger: none

   lockBehavior: runLatest

   pool:
     vmImage: ubuntu-latest

   stages:
     - stage: Build
       jobs:
         - job: Build
           steps:
             - script: mkdir out && echo "$(Build.BuildNumber)" > out/version.txt
             - publish: out
               artifact: app

     - stage: Test
       jobs:
         - deployment: Deploy
           environment: lab-test
           strategy:
             runOnce:
               deploy:
                 steps:
                   - script: cat $(Pipeline.Workspace)/app/version.txt

     - stage: Production
       jobs:
         - job: Confirm
           pool: server
           timeoutInMinutes: 60
           steps:
             - task: ManualValidation@1
               inputs:
                 notifyUsers: ''
                 instructions: Look at the test environment, then resume.
                 onTimeout: reject

         - deployment: Deploy
           dependsOn: Confirm
           environment: lab-production
           strategy:
             runOnce:
               preDeploy:
                 steps:
                   - script: echo "Take a backup"
               deploy:
                 steps:
                   - script: cat $(Pipeline.Workspace)/app/version.txt
               on:
                 failure:
                   steps:
                     - script: echo "Roll back"
                 success:
                   steps:
                     - script: echo "Announce the release"
   ```

2. Create the environments, then create the pipeline and run it once:

   ```bash
   ./scripts/create-environments.sh lab-test lab-production
   ```

3. **Pipelines → Environments → lab-production → ⋯ → Approvals and checks → +**:

   | Check | Setting |
   | --- | --- |
   | Approvals | Yourself. Under *Advanced* leave self-approval on for the lab; in real projects turn it off |
   | Branch control | Allowed branches: `refs/heads/main` |
   | Business hours | Your time zone, Monday–Friday 09:00–17:00 |
   | Exclusive lock | On |

4. Run on `main`. Look at the **waiting** stage and the list of checks. Approve it. Also try **Defer approval** to a later time.
5. Run from another branch. **Expected result:** *Branch control* fails; no approval helps.
6. Start two runs quickly. With `runLatest` the older one is cancelled at the lock.
7. **The important point:** delete the environment name from the YAML and you also lose access to everything that belongs to it. A developer cannot remove a check by editing the file.

**Difference:** `ManualValidation` is a **step in the YAML**, so developers can remove it. An approval on the environment belongs to the **owner of the environment**.

Clean up the *Business hours* check now, or evening labs will wait until morning.

## Lab 6.9 Run your own agent

**Goal:** a private agent, isolated in a container, that is removed after one job.

1. Organization settings → Agent pools → **Add pool** → *Self-hosted*, name `lab-pool`.
2. Create a personal access token with only **Agent Pools (Read & manage)** and an expiry of 1 day. It is used for registration only. In an Entra organization you can use a service principal or the **device code** method and avoid the token.
3. Save in an empty folder:

   ```dockerfile
   # file: Dockerfile
   FROM ubuntu:24.04
   RUN apt-get update \
     && apt-get install -y --no-install-recommends ca-certificates curl git jq libicu74 unzip \
     && rm -rf /var/lib/apt/lists/*
   RUN useradd --create-home agent
   WORKDIR /azp
   COPY start.sh .
   RUN chmod +x start.sh && chown -R agent /azp
   USER agent
   ENTRYPOINT ["./start.sh"]
   ```

   ```bash
   # file: start.sh
   #!/usr/bin/env bash
   # Registers an agent, runs one job, and removes the registration.
   set -euo pipefail
   : "${AZP_URL:?}" "${AZP_POOL:?}" "${AZP_TOKEN:?}"

   case "$(uname -m)" in
     x86_64) platform=linux-x64 ;;
     aarch64) platform=linux-arm64 ;;
     *) echo "Unsupported CPU" >&2; exit 1 ;;
   esac

   # Ask the organization for the agent version that it expects.
   url=$(curl -fsSL -u "user:$AZP_TOKEN" "$AZP_URL/_apis/distributedtask/packages/agent?platform=$platform&\$top=1&api-version=7.1" | jq -r '.value[0].downloadUrl')
   curl -fsSL "$url" | tar -xz

   token=$AZP_TOKEN
   unset AZP_TOKEN   # jobs must not see the token
   cleanup() { ./config.sh remove --unattended --auth pat --token "$token" || true; }
   trap cleanup EXIT

   ./config.sh --unattended --acceptTeeEula --replace \
     --url "$AZP_URL" --auth pat --token "$token" \
     --pool "$AZP_POOL" --agent "$(hostname)" --work _work
   ./run.sh --once
   ```

   Remove the `# file:` line from `start.sh`, so that `#!` is the first line.
4. Build and start. Type the token when you are asked; it does not appear in the shell history:

   ```bash
   docker build -t lab-agent . && read -rs "?Token: " AZP_TOKEN && export AZP_TOKEN && docker run --rm -e AZP_URL=https://dev.azure.com/$ADO_ORG -e AZP_POOL=lab-pool -e AZP_TOKEN lab-agent
   ```

   In Bash instead of Zsh, use `read -rsp "Token: " AZP_TOKEN`.
5. Wait for *Listening for Jobs*. The agent is **online** in the pool. Run:

   ```yaml
   # file: pipelines/self-hosted.yml
   trigger: none

   pool: lab-pool

   steps:
     - script: |
         echo "Agent $(Agent.Name), version $(Agent.Version)"
         id
       displayName: Where am I?
   ```

6. **Expected result:** the job runs, the container stops, and the agent disappears from the pool.

**Discuss**

- Which connection did you open in the firewall? None. The agent calls out on port 443.
- Start the container again and add `demands: docker` to the pool. The job waits, because no agent has this capability.
- Compare a permanent agent (fast, but files stay) with this one (clean, but it downloads everything).

Delete the token afterwards. Installation directly on a machine: [self-hosted-agent.md](../self-hosted-agent.md).

## Lab 6.10 Managed DevOps Pools 💰 and choosing agents

### A. Create a pool

You pay for the VMs while they exist. Needs an organization connected to the same Entra tenant as the subscription 🏢.

1. Register the providers:

   ```bash
   az provider register --namespace Microsoft.DevOpsInfrastructure && az provider register --namespace Microsoft.DevCenter
   ```

2. Azure portal → **Managed DevOps Pools → Create**: resource group `rg-az401`, your organization, maximum agents **1**, a small VM size, image *Azure Pipelines – Ubuntu 24.04*, agent state **Fresh agent every time**, standby **Off**.
3. Use it: `pool: <pool name>`. The first job waits a few minutes for the VM.
4. If it stays queued, check the quota of the VM size for *Managed DevOps Pools* in the region, and the permission *Administrator* on the organization's agent pools.
5. Delete the pool.

### B. Design exercise

Choose for each case and give a reason: hosted, self-hosted VM, Managed DevOps Pool, or GitHub ARC.

| Case | Your choice |
| --- | --- |
| Open-source library on GitHub | |
| 40 developers, private database in a VNet, Azure Pipelines, nobody wants to patch VMs | |
| Tests need a USB device in the laboratory | |
| 200 GitHub repositories, an AKS platform team exists | |

<details><summary>Suggested answers</summary>GitHub-hosted (free for public repositories); Managed DevOps Pool in the VNet; self-hosted; ARC.</details>

### C. Cost estimate

Take one month of runs: `minutes per run × runs per day × 22`. Compare with the free 1,800 minutes, one paid hosted parallel job, and a VM that runs all day. When does waiting time cost more than a second parallel job?

## Lab 6.11 The same CI in GitHub Actions; Azure Pipelines for GitHub

**A. GitHub Actions.** Copy `node-api` into the `az401-gh` repository and add:

```yaml
# file: .github/workflows/node-ci.yml
name: node-ci

on:
  push:
    branches: [main]
    paths: [node-api/**, .github/workflows/node-ci.yml]
  pull_request:
    paths: [node-api/**, .github/workflows/node-ci.yml]

permissions:
  contents: read

concurrency:
  group: node-ci-${{ github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    strategy:
      matrix:
        node: [22, 24]
    defaults:
      run:
        working-directory: node-api
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: ${{ matrix.node }}
          cache: npm
          cache-dependency-path: node-api/package-lock.json
      - run: npm ci
      - run: npm run test:ci
      - uses: actions/upload-artifact@v7
        if: always()
        with:
          name: test-results-${{ matrix.node }}
          path: node-api/test-results
          retention-days: 7
```

Mark the differences to `pipelines/first.yml`: trigger, pool, checkout, cache, permissions.

**B. Azure Pipelines builds a GitHub repository.**

1. Pipelines → New pipeline → **GitHub** → sign in → choose `az401-gh`. Approve the **Azure Pipelines** app for this one repository.
2. *Starter pipeline*, then replace the content. For GitHub, `pr:` **does** work:

   ```yaml
   # file: azure-pipelines.yml
   trigger:
     branches:
       include: [main]

   pr:
     branches:
       include: [main]

   pool:
     vmImage: ubuntu-latest

   steps:
     - task: UseNode@1
       inputs:
         version: '24.x'
     - script: npm ci && npm test
       workingDirectory: node-api
   ```

3. Open a pull request in GitHub. Both checks appear. Comment `/azp run` to start the Azure pipeline again.
4. Pipeline → Triggers → *Pull request validation*: look at the settings for **forks**. Keep *Make secrets available to builds of forks* **off**.
5. Add one of the checks as *required* in the ruleset of [Lab 2.8](02-version-control-with-git.md#lab-28-rulesets-in-github).

## Lab 6.12 Local, unit and integration tests

1. **Local, seconds:** `cd node-api && npm run lint && npm test`. Which file has no server? `price.unit.test.js`.
2. **Integration, in-process:** `npm run test:integration`. It checks routing, input and output together.
3. **Integration with a real service.** The pipeline starts a database next to the job:

   ```yaml
   # file: pipelines/integration.yml
   trigger: none

   resources:
     containers:
       - container: postgres
         image: postgres:17-alpine
         env:
           POSTGRES_PASSWORD: only-for-this-test
         ports:
           - 5432:5432

   pool:
     vmImage: ubuntu-latest

   services:
     db: postgres

   steps:
     - checkout: none
     - script: |
         for i in $(seq 1 30); do pg_isready -h localhost -p 5432 && break; sleep 1; done
         psql -h localhost -U postgres -c "create table orders(id int primary key, total numeric check (total >= 0));"
         psql -h localhost -U postgres -c "insert into orders values (1, 90);"
         if psql -h localhost -U postgres -c "insert into orders values (2, -5);"; then
           echo "##vso[task.logissue type=error]A negative total was accepted"
           exit 1
         fi
       displayName: Test the database rule
       env:
         PGPASSWORD: only-for-this-test
   ```

   In GitHub Actions the same key is `jobs.<job>.services`.
4. **Smoke test after a deployment:** one call to `/healthz` that must answer 200. You add it in [Lab 7.1](07-deployments-and-iac.md#lab-71-release-to-app-service-with-a-slot-swap-).
5. **Sort these** into functional and non-functional: wrong password is rejected; page loads in 2 seconds; works with a screen reader; discount is calculated; survives the loss of one server.

## Lab 6.13 Code coverage

```yaml
# file: pipelines/coverage.yml
trigger: none

pool:
  vmImage: ubuntu-latest

jobs:
  - job: Node
    steps:
      - task: UseNode@1
        inputs:
          version: '24.x'
      - script: npm ci && npm run test:ci
        workingDirectory: node-api
      - task: PublishTestResults@2
        condition: succeededOrFailed()
        inputs:
          testResultsFormat: JUnit
          testResultsFiles: node-api/test-results/junit.xml
      - task: PublishCodeCoverageResults@2
        condition: succeededOrFailed()
        inputs:
          summaryFileLocation: node-api/coverage/cobertura-coverage.xml
          failIfCoverageEmpty: true

  - job: Java
    steps:
      - task: Maven@4
        inputs:
          mavenPomFile: java-api/pom.xml
          goals: verify
          options: -B
          publishJUnitResults: true
          testResultsFiles: '**/surefire-reports/TEST-*.xml'
          javaHomeOption: JDKVersion
          jdkVersionOption: '1.17'
      - task: PublishCodeCoverageResults@2
        inputs:
          summaryFileLocation: java-api/target/site/jacoco/jacoco.xml
          pathToSources: java-api/src/main/java
          failIfCoverageEmpty: true
```

1. Open the **Code Coverage** tab.
2. Locally, open `node-api/coverage/lcov-report/index.html` and find the yellow mark: a branch that was not taken.
3. **100% is not proof.** Remove the `expect(...)` part around a call in `price.unit.test.js`, so that only the call is left. Coverage stays the same, but the test no longer checks anything.
4. If you added `azurepipelines-coverage.yml` ([Lab 2.11](02-version-control-with-git.md#lab-211-traceability-and-deep-links)), use this pipeline as build validation and open a pull request with an untested function. The coverage of the changed lines is shown there.

## Lab 6.14 Load tests and Azure Load Testing 💰

**A. On your computer, free.** Start the API, then the test:

```bash
docker run -d --rm --name api -p 8080:8080 node-api:1.0.0
```

```bash
docker run --rm -v ~/az401-app/load:/mnt/load -e TARGET_URL=http://host.docker.internal:8080 locustio/locust -f /mnt/load/locustfile.py --headless -u 20 -r 5 -t 30s
```

Read the table: requests per second, failures, and the 95% column. Repeat with `-u 500`. Which number changes first? Stop with `docker stop api`. On Linux add `--add-host=host.docker.internal:host-gateway`.

**B. In Azure.** You pay for virtual user hours; check the current free amount on the pricing page. You need a public address, for example the web app of [Lab 7.1](07-deployments-and-iac.md#lab-71-release-to-app-service-with-a-slot-swap-).

> Only test systems that belong to you. Load on somebody else's service is an attack.

1. ```bash
   az extension add --name load && az load create --name lt-az401 --resource-group rg-az401 --location $LOCATION
   ```

   If the region does not support it, choose another one.
2. Give the identity of the service connection the role **Load Test Contributor** on `lt-az401`.
3. Install the extension **Azure Load Testing** from the Marketplace in your organization. Without it, the pipeline fails with *task is missing: AzureLoadTest*.
4. ```yaml
   # file: pipelines/load-test.yml
   # needs-extension: AzureLoadTest
   trigger: none

   parameters:
     - name: targetUrl
       type: string
       default: https://my-app.azurewebsites.net

   pool:
     vmImage: ubuntu-latest

   steps:
     - task: AzureLoadTest@1
       inputs:
         azureSubscription: sc-azure-labs
         loadTestConfigFile: load/loadtest.yaml
         loadTestResource: lt-az401
         resourceGroup: rg-az401
         env: |
           [
             { "name": "TARGET_URL", "value": "${{ parameters.targetUrl }}" }
           ]
     - publish: $(System.DefaultWorkingDirectory)/loadTest
       artifact: load-results
       condition: succeededOrFailed()
   ```

5. Open the result in the Azure portal and add the web app as an **app component**, to see CPU and memory next to the response time.
6. **Make the gate fail:** set `p95(response_time_ms) > 1` in [`load/loadtest.yaml`](code/load/loadtest.yaml). The step and the pipeline fail.
7. Clean up: `az load delete --name lt-az401 --resource-group rg-az401 --yes`

## Lab 6.15 Quality gates

**Goal:** three gates that need no person.

| Gate | Where | Already done in |
| --- | --- | --- |
| Coverage ≥ 80% | `jest` and JaCoCo rules fail the build | Code |
| No failed test on a pull request | Build validation | Lab 2.7 |
| No high vulnerability in production packages | Pipeline step | Lab 6.3 |

Add your own gate: the image must not grow without a decision.

```yaml
# file: pipelines/size-gate.yml
trigger: none

pool:
  vmImage: ubuntu-latest

variables:
  maxImageMb: 300

steps:
  - script: docker build -t candidate node-api
    displayName: Build image
  - script: |
      size=$(( $(docker image inspect candidate --format '{{.Size}}') / 1024 / 1024 ))
      echo "Image size: ${size} MB, limit: $(maxImageMb) MB"
      if [ "$size" -gt "$(maxImageMb)" ]; then
        echo "##vso[task.logissue type=error]Image is larger than the limit"
        exit 1
      fi
    displayName: Size gate
```

Set `maxImageMb` to 50 and see it fail. **Release gates** (alerts, open bugs, time) follow in [Lab 7.4](07-deployments-and-iac.md#lab-74-release-gates-and-checks).

## Lab 6.16 Pipelines, tests and gates with Copilot and MCP 🤖

**A. Write a pipeline.** Agent mode:

```text
Create pipelines/copilot.yml for Azure Pipelines.
- Trigger only for changes in react-web on main.
- ubuntu-latest, Node 24 with the task UseNode@1, cache for npm.
- Run npm ci, npm run test:ci, npm run build.
- Publish test results, code coverage with PublishCodeCoverageResults@2, and the dist folder.
- No secrets. No tasks that are deprecated.
```

Review: does every task exist? Are the versions current? Then compile it without running it:

```bash
./scripts/preview-pipeline.sh <pipeline-id> pipelines/copilot.yml > /dev/null && echo valid
```

**B. Close a gap in the tests:**

```text
Run npm run test:ci in node-api. Which branches are not covered?
Write tests for them. Do not change production code and do not lower the threshold.
```

**Check the quality of the tests** by breaking the code on purpose: change `percent > 100` to `percent > 1000` in `price.js`. At least one test must fail. Restore the file.

**C. Find the reason for a failure with MCP.** Break a test, push, wait for the red run:

```text
The last run of lab-first failed. Use the Azure DevOps tools to read the log and the failed tests.
Tell me: the failing step, the exact error, the probable commit, and a suggested fix.
Separate facts from assumptions. Do not change or rerun anything.
```

**D. Discuss:** should an agent be allowed to rerun a failed gate until it is green? No. It would hide flaky tests and real problems.

## Lab 6.17 Pipeline health and flaky tests

1. **Overview:** pipeline → **Analytics**: pass rate, duration, test failures. Look at the 80th percentile of the duration.
2. **By script:**

   ```bash
   ./scripts/analytics.sh $ADO_ORG $ADO_PROJECT 30
   ```

3. **Create a flaky test** in `node-api/test/flaky.unit.test.js`:

   ```javascript
   // file: node-api/test/flaky.unit.test.js
   test('sometimes fails', () => {
     expect(Math.random()).toBeGreaterThan(0.4);
   });
   ```

4. Run `lab-first` five times on the same commit:

   ```bash
   for i in 1 2 3 4 5; do az pipelines run --name lab-first --query buildNumber -o tsv; done
   ```

   Same code, different results: that is the definition of flaky.
5. Project settings → Pipelines → **Test management** → turn on *Flaky test detection* and choose whether flaky tests count in the pass percentage.
6. In a failed run: **Tests** → select the test → **Mark flaky**.
7. **Fix it properly.** Typical causes: random values, time, order, shared data, waiting for a fixed time. Inject the value instead of using `Math.random()` in the test. Then delete the lab file.

## Lab 6.18 Optimize time and cost

1. Save the slow version, run it twice and note the time:

   ```yaml
   # file: pipelines/optimize.yml
   trigger: none

   pool:
     vmImage: ubuntu-latest

   variables:
     npm_config_cache: $(Pipeline.Workspace)/.npm

   steps:
     - checkout: self
       fetchDepth: 1

     - task: UseNode@1
       inputs:
         version: '24.x'

     - task: Cache@2
       displayName: Cache npm packages
       inputs:
         key: 'npm | "$(Agent.OS)" | react-web/package-lock.json'
         restoreKeys: |
           npm | "$(Agent.OS)"
         path: $(npm_config_cache)

     - script: npm ci --prefer-offline
       workingDirectory: react-web
       retryCountOnTaskFailure: 2
       timeoutInMinutes: 5

     - script: npm run test:ci && npm run build
       workingDirectory: react-web
   ```

   First run it with the *Cache* task disabled (`enabled: false`), then enabled, then once more.
2. **Expected result:** the third run reports a *cache hit*. For a small project the saving may be zero, because restoring also takes time. **Measure; do not assume.**
3. Fill in:

   | Change | Before | After | Saves time, money or both? |
   | --- | --- | --- | --- |
   | Cache | | | |
   | `fetchDepth: 1` | | | |
   | Path filter | runs per week | | |
   | Matrix in parallel | | | |
   | Cancel old pull request builds | | | |

4. In a run, look at the time of each step. Optimize the longest one first.

## Lab 6.19 Retention

1. Project settings → Pipelines → **Settings**: note the days for runs, artifacts and pull request runs.
2. Keep one run by hand: run → ⋯ → **Retain**.
3. Keep every production run for one year with a **lease**:

   ```yaml
   # file: pipelines/retain.yml
   trigger: none

   pool:
     vmImage: ubuntu-latest

   steps:
     - checkout: none
     - script: |
         body=$(jq -n --argjson run "$(Build.BuildId)" --argjson def "$(System.DefinitionId)" \
           '[{daysValid: 365, definitionId: $def, runId: $run, ownerId: ("User:" + env.OWNER), protectPipeline: false}]')
         curl -sS --fail-with-body -X POST \
           "$(System.CollectionUri)$(System.TeamProjectId)/_apis/build/retention/leases?api-version=7.1" \
           -H "Authorization: Bearer $SYSTEM_ACCESSTOKEN" \
           -H "Content-Type: application/json" -d "$body" | jq '.value[] | {leaseId, validUntil}'
       displayName: Keep this run for a year
       env:
         SYSTEM_ACCESSTOKEN: $(System.AccessToken)
         OWNER: $(Build.RequestedForId)
   ```

4. **Test:** try to delete the run. It is refused until the lease is removed.
5. **Design a policy:**

   | Item | Keep | Reason |
   | --- | --- | --- |
   | Pull request runs | days | |
   | `main` runs | days | |
   | Production releases | years | Audit, rollback |
   | Packages | versions | [Lab 8.10](08-package-management.md#lab-810-retention-and-clean-up) |
   | Container images | | |
   | GitHub artifacts | `retention-days` | |

## Clean up

```bash
for p in lab-triggers lab-order lab-variables; do id=$(az pipelines show --name $p --query id -o tsv 2>/dev/null) && [ -n "$id" ] && az pipelines delete --id $id --yes; done
```

Remove `lab-pool`, the token, and the paid resources.
