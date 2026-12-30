# Module 11 labs: monitoring and instrumentation with AI agents

**Theory:** [Module 11](../theory/11-monitoring-and-ai-agents.md) · **Before you start:** [Lab 0](00-setup.md)

| Lab | Topic |
| --- | --- |
| 11.1 | Dashboard: flow of work, cycle time, lead time |
| 11.2 | Time to recovery and other delivery metrics |
| 11.3 | Analyze pipeline and test results |
| 11.4 | KQL basics on your computer |
| 11.5 | Investigate an incident with KQL |
| 11.6 | Infrastructure: CPU, memory, disk, network |
| 11.7 | Pipeline data in Log Analytics 💰 |
| 11.8 | Audit log of Azure DevOps 🏢 |
| 11.9 | GitHub insights and charts |
| 11.10 | Alerts for pipelines and workflows |
| 11.11 | Distributed tracing on your computer |
| 11.12 | Application Insights and alerts 💰 |
| 11.13 | 🤖 Azure Copilot Observability Agent 💰 |
| 11.14 | 🤖 Azure SRE Agent 💰 |
| 11.15 | 🤖 GitHub Copilot agent logs |
| 11.16 | 🤖 Natural language to KQL |

Labs 11.4 to 11.6 and 11.11 are complete **simulations** that need only Docker.

## Lab 11.1 Dashboard: flow of work, cycle time, lead time

You need work items that have moved over some days ([Module 3](03-azure-boards.md)). New data needs some minutes to reach Analytics.

1. **Overview → Dashboards → New dashboard**: `Delivery`, team dashboard.
2. Add and configure:

   | Widget | Setting | Question it answers |
   | --- | --- | --- |
   | Cumulative Flow Diagram | Stories, last 30 days | Where does work wait? |
   | Lead Time | Stories, 30 days | How long does a request take? |
   | Cycle Time | Stories, 30 days | How long do we work on it? |
   | Velocity | 6 iterations | How much fits into a sprint? |
   | Query Tile | *Open bugs*, red above 5 | Is quality getting worse? |
   | Build History | `lab-first` | Is the build stable? |
   | Deployment Status | `lab-trace` | What is deployed where? |
   | Test Results Trend (Advanced) | `lab-first` | Are tests getting slower or less stable? |

3. **Read the cumulative flow diagram.** A band that becomes wider is a queue in front of the next step. Which one is widest?
4. **Read the cycle time scatter.** Select a point far above the average. What happened to this item?
5. **Remove one widget** that never changes a decision. A dashboard with 20 widgets is not read.

## Lab 11.2 Time to recovery and other delivery metrics

There is no ready widget for *time to recovery*. You define it and calculate it.

1. **Definition for this lab:** time from the first failed production run to the next successful one.
2. By script from Azure DevOps Analytics:

   ```bash
   ./scripts/analytics.sh $ADO_ORG $ADO_PROJECT 30
   ```

3. By KQL with the simulated data. First do step 1 of Lab 11.4, then:

   ```kusto
   PipelineRuns_CL
   | sort by Pipeline asc, TimeGenerated asc
   | extend Previous = iff(prev(Pipeline) == Pipeline, prev(Result), "")
   | where Result == "Failed" and Previous != "Failed"
   | project Pipeline, FailedAt = TimeGenerated
   | join kind=inner (PipelineRuns_CL | where Result == "Succeeded" | project Pipeline, FixedAt = TimeGenerated) on Pipeline
   | where FixedAt > FailedAt
   | summarize FixedAt = min(FixedAt) by Pipeline, FailedAt
   | summarize Incidents = count(), MeanHours = round(avg((FixedAt - FailedAt) / 1h), 1) by Pipeline
   ```

   **Expected result:** `shop-web` has the most incidents and the slowest recovery.
4. **Discuss the definition.** A failed pipeline is not always an incident for users, and an incident can happen without a failed pipeline. Better sources: incident work items (created → closed) or alerts (fired → resolved). Write the definition next to the number on your dashboard. Add it as a **Markdown widget**.

## Lab 11.3 Analyze pipeline and test results

1. Pipeline → **Analytics → Pipeline pass rate**: which task fails most often?
2. **Pipeline duration**: compare the 50th and the 80th percentile. A large gap means that the time is unstable, for example because jobs wait for an agent.
3. **Test failures**: sort by failure count, open a test, and look at the history. Failures on **different** commits point to a flaky test or environment; failures from **one** commit on point to a change.
4. Run → Tests → *Group by: Failing since*.
5. **With MCP** 🤖:

   ```text
   Read the last 20 runs of lab-first. Make a table: failed step, number of failures, first and last date.
   Which failure should we fix first? Use only data that you have read, and give links to the runs.
   ```

   Check two numbers yourself.

## Lab 11.4 KQL basics on your computer

The Kusto emulator from Microsoft runs in Docker (about 4 GB of memory). The data is invented and has the same tables as Application Insights and Log Analytics.

1. ```bash
   cd kql && ./lab.sh start
   ```

   **Expected result:** five tables with a number of rows. Queries such as `ago(2h)` count from the start of the lab, so finish in about an hour, or run `./lab.sh stop && ./lab.sh start`.
2. Save a query in a file and run it with `./lab.sh query -f q.kql`, or put it directly in the command: `./lab.sh query 'AppRequests | take 5'`.
3. Write these queries. Look at the answer only after you have tried:

   | Task | Operators |
   | --- | --- |
   | a. Ten newest failed requests with time, name and duration | `where`, `project`, `top` |
   | b. Requests and failure rate for each name | `summarize`, `sumif` |
   | c. P95 for each hour of the last 6 hours | `bin`, `percentile` |
   | d. How many different exceptions, and when did each start? | `min`, `count` |

   <details><summary>Answer a</summary>

   ```kusto
   AppRequests
   | where Success == false
   | top 10 by TimeGenerated desc
   | project TimeGenerated, Name, DurationMs
   ```

   </details>
   <details><summary>Answer b</summary>

   ```kusto
   AppRequests
   | summarize Requests = sum(ItemCount), FailedPct = round(100.0 * sumif(ItemCount, Success == false) / sum(ItemCount), 2) by Name
   | order by FailedPct desc
   ```

   </details>
   <details><summary>Answer c</summary>

   ```kusto
   AppRequests
   | where TimeGenerated > ago(6h)
   | summarize P95 = round(percentile(DurationMs, 95)) by bin(TimeGenerated, 1h)
   | order by TimeGenerated asc
   ```

   </details>
   <details><summary>Answer d</summary>

   ```kusto
   AppExceptions
   | summarize Count = count(), First = min(TimeGenerated) by ExceptionType
   ```

   </details>

4. **Why `sum(ItemCount)` and not `count()`?** With sampling, one stored row can stand for several requests.

## Lab 11.5 Investigate an incident with KQL

**Situation:** customers say that orders are slow, and sometimes fail. Find the cause in five steps. Each answer leads to the next question.

1. **What is slow, and since when?**

   ```kusto
   AppRequests
   | where Name == "POST /orders" and TimeGenerated > ago(4h)
   | summarize Avg = round(avg(DurationMs)), P50 = round(percentile(DurationMs, 50)), P95 = round(percentile(DurationMs, 95)) by bin(TimeGenerated, 1h)
   | order by TimeGenerated asc
   ```

2. **What changed at that time?**

   ```kusto
   AppRequests
   | summarize Requests = sum(ItemCount), FailedPct = round(100.0 * sumif(ItemCount, Success == false) / sum(ItemCount), 2), P95 = round(percentile(DurationMs, 95)), FirstSeen = min(TimeGenerated) by AppVersion, Name
   | order by Name asc, AppVersion asc
   ```

   **Expected result:** only `POST /orders` in version 2.0 is slow, and about 16% fail.
3. **Where is the time spent?**

   ```kusto
   AppRequests
   | where Name == "POST /orders"
   | join kind=inner (AppDependencies | summarize Calls = count(), SqlMs = sum(DurationMs) by OperationId) on OperationId
   | summarize CallsPerRequest = avg(Calls), SqlMs = round(avg(SqlMs)), TotalMs = round(avg(DurationMs)) by AppVersion
   ```

   **Expected result:** 12 database calls per request in place of 1. This is an **N+1 query**.
4. **What do the errors say?**

   ```kusto
   AppExceptions
   | where TimeGenerated > ago(2h)
   | summarize Count = count() by ExceptionType, OuterMessage
   ```

5. **One example from start to end:**

   ```kusto
   let id = toscalar(AppRequests | where Success == false and AppVersion == "2.0" | take 1 | project OperationId);
   union withsource = Table AppRequests, AppDependencies, AppExceptions
   | where OperationId == id
   | project TimeGenerated, Table, Name, DurationMs, ExceptionType
   | order by Table asc
   | take 5
   ```

6. **Write the result in four lines:** effect, cause, evidence, next step. The first step is not a code change but the fastest way to help users: go back to version 1.9 ([Lab 7.11](07-deployments-and-iac.md#lab-711-resiliency-and-rollback)). Then create a bug with the link to the evidence.

## Lab 11.6 Infrastructure: CPU, memory, disk, network

Three servers, and each has a different story.

1. **CPU, before and during the incident:**

   ```kusto
   Perf
   | where CounterName == "% Processor Time"
   | summarize Before = round(avgif(CounterValue, TimeGenerated < ago(2h))), After = round(avgif(CounterValue, TimeGenerated > ago(2h))) by Computer
   ```

   The database server is busy. Is this the **cause**, or a **result** of the 12 queries? Compare the times with Lab 11.5.
2. **Memory leak.** Which server loses memory slowly?

   ```kusto
   Perf
   | where CounterName == "Available MBytes"
   | summarize Mem = round(avg(CounterValue)) by Computer, bin(TimeGenerated, 8h)
   | order by Computer asc, TimeGenerated asc
   ```

   This server has had no failure yet. This is why you look at **trends**, and not only at thresholds.
3. **Disk: when is it full?**

   ```kusto
   Perf
   | where CounterName == "% Free Space" and Computer == "vm-sql-1"
   | summarize (Start, FreeStart) = arg_min(TimeGenerated, CounterValue), (End, FreeEnd) = arg_max(TimeGenerated, CounterValue)
   | extend PerHour = (FreeStart - FreeEnd) / ((End - Start) / 1h)
   | project FreeNow = round(FreeEnd, 1), HoursLeft = round(FreeEnd / PerHour, 0)
   ```

4. **Saturation:** disk queue (`Disk Queue Length`) for `vm-sql-1` in the last 3 hours. Write this query yourself.
5. **Network:** average `Bytes Total/sec` for each server in MB. Is the network part of this incident?
6. **In Azure** you find the same data in **VM → Insights** and in **Metrics**. Host metrics such as *Percentage CPU* are always there; memory and disk space inside the VM need the Azure Monitor Agent.

Stop the simulation with `./lab.sh stop`. Do Lab 11.2, step 3, first.

## Lab 11.7 Pipeline data in Log Analytics 💰

**Goal:** every production run writes one row, so that you can compare delivery data with application data. The cost is a few cents.

1. You need the workspace of [Lab 7.1](07-deployments-and-iac.md#lab-71-release-to-app-service-with-a-slot-swap-) or a new one. Find the **object ID** of the identity behind `sc-azure-labs`: service connection → *Manage App registration* → *Managed application in local directory*.
2. As owner of the resource group:

   ```bash
   WS=$(az monitor log-analytics workspace list --resource-group rg-az401 --query "[0].name" -o tsv) && az deployment group create --name pipeline-logs --resource-group rg-az401 --template-file infra/bicep/pipeline-logs.bicep --parameters workspaceName=$WS senderObjectId=<object-id> --query properties.outputs
   ```

   The role is given for the **data collection rule** only: the pipeline can write rows, but cannot read any logs.
3. Save `endpoint` and `immutableId`:

   ```bash
   az pipelines variable-group create --name lab-logs --variables logsEndpoint=<endpoint> dcrId=<immutableId>
   ```

4. ```yaml
   # file: templates/send-run-log.yml
   parameters:
     - name: stage
       type: string

   steps:
     - task: AzureCLI@3
       displayName: Write run to Log Analytics
       condition: always()
       continueOnError: true        # logging must never stop a release
       inputs:
         connectionType: azureRM
         azureSubscription: sc-azure-labs
         scriptType: bash
         scriptLocation: inlineScript
         inlineScript: |
           set -euo pipefail
           token=$(az account get-access-token --resource https://monitor.azure.com --query accessToken -o tsv)
           jq -n --arg p "$(Build.DefinitionName)" --arg r "$(Build.BuildId)" --arg s "${{ parameters.stage }}" \
             --arg res "$(Agent.JobStatus)" --arg c "$(Build.SourceVersion)" \
             '[{TimeGenerated: (now | todate), Pipeline: $p, RunId: $r, Stage: $s, Result: $res, Commit: $c}]' |
             curl -sS --fail-with-body -X POST \
               "$(logsEndpoint)/dataCollectionRules/$(dcrId)/streams/Custom-PipelineRuns_CL?api-version=2023-01-01" \
               -H "Authorization: Bearer $token" -H "Content-Type: application/json" --data-binary @-
   ```

   ```yaml
   # file: pipelines/logged.yml
   trigger: none

   parameters:
     - name: fail
       displayName: Fail on purpose
       type: boolean
       default: false

   variables:
     - group: lab-logs

   pool:
     vmImage: ubuntu-latest

   steps:
     - script: test "${{ parameters.fail }}" != "True"
       displayName: Deploy
     - template: ../templates/send-run-log.yml
       parameters:
         stage: Production
   ```

5. Run it three times, one of them with *Fail on purpose*. The first rows can need some minutes.
6. **Portal → workspace → Logs:** `PipelineRuns_CL | summarize count() by Pipeline, Result`. The query from Lab 11.2 works here too.
7. **GitHub** can write to the same table: give `id-az401-github` the role *Monitoring Metrics Publisher* on the rule, and use the same `curl` after `azure/login`.
8. **Release annotations:** the task `AzureWebApp@1` marks each deployment in Application Insights when the app has a connection string. Open *Application Insights → Performance* and look for the marker on the time line.

## Lab 11.8 Audit log of Azure DevOps 🏢

1. Organization settings → Policies → turn on **Log audit events**. This exists only for organizations connected to Microsoft Entra ID. It is off at the start.
2. Do something that is recorded, for example change a permission or create a service connection. Then open **Organization settings → Auditing** and find it: who, when, from which address.
3. **Export** to CSV for a period. Entries are kept for 90 days; that is too short for many rules.
4. **Streams → New stream → Azure Monitor Logs**: enter the workspace. Other targets are Splunk and Azure Event Grid.
5. After some time, in the workspace:

   ```kusto
   AzureDevOpsAuditing
   | where TimeGenerated > ago(7d)
   | where Category in ("Create", "Modify", "Remove")
   | summarize Changes = count(), Last = max(TimeGenerated) by ActorUPN, OperationName, ProjectName
   | order by Changes desc
   ```

6. **Personal access tokens in use:**

   ```kusto
   AzureDevOpsAuditing
   | where AuthenticationMechanism startswith "PAT"
   | summarize Uses = count(), Addresses = dcount(IpAddress) by ActorUPN
   ```

   Which three operations should send an alert to the security team?

## Lab 11.9 GitHub insights and charts

1. Repository → **Insights**: *Pulse*, *Contributors*, *Traffic*, *Dependency graph*.
2. **Insights → Actions usage and performance metrics** (organization or repository, depending on your plan): which workflow uses the most minutes?
3. **By command,** in every plan. Failure rate and average duration of the last 50 runs:

   ```bash
   gh run list --limit 50 --json workflowName,conclusion,startedAt,updatedAt --jq 'group_by(.workflowName)[] | {workflow: .[0].workflowName, runs: length, failed: (map(select(.conclusion=="failure")) | length), avgSeconds: ((map((.updatedAt|fromdate) - (.startedAt|fromdate)) | add / length) | floor)}'
   ```

4. **Lead time of pull requests** in hours:

   ```bash
   gh pr list --state merged --limit 50 --json number,createdAt,mergedAt --jq 'map({number, hours: (((.mergedAt|fromdate) - (.createdAt|fromdate)) / 3600 | . * 10 | floor / 10)}) | sort_by(.hours) | reverse | .[0:5]'
   ```

5. **GitHub Projects → Insights → New chart**: *Status* by *time* (burn-up). Group by assignee or label.

## Lab 11.10 Alerts for pipelines and workflows

**A. Azure Pipelines**

1. Project settings → **Notifications → New subscription → Build → A build fails**. Filter: pipeline `lab-web-release` and branch `main`. Deliver to the team.
2. Turn **off** a notification that nobody reads.
3. **Teams** 🏢: `@Azure Pipelines subscribe <pipeline-address>`, or a **service hook** (Project settings → Service hooks) for your own receiver, as in [Lab 4.9](04-collaboration-docs-mcp.md#lab-49-webhooks-and-service-hooks).
4. **Work item for a failure:** pipeline → ⋯ → Settings → *Automatically create work item on failure*. Useful for `main`, noise for branches.

**B. GitHub Actions.** One workflow watches the others:

```yaml
# file: .github/workflows/alert.yml
name: alert

on:
  workflow_run:
    workflows: [node-ci, web]
    types: [completed]
    branches: [main]

permissions: {}

jobs:
  failure:
    if: github.event.workflow_run.conclusion == 'failure'
    runs-on: ubuntu-latest
    permissions:
      issues: write
    steps:
      - name: Create one issue, or comment on the open one
        env:
          GH_TOKEN: ${{ github.token }}
          GH_REPO: ${{ github.repository }}
          NAME: ${{ github.event.workflow_run.name }}
          URL: ${{ github.event.workflow_run.html_url }}
        run: |
          title="Workflow failed on main: $NAME"
          number=$(gh issue list --state open --search "in:title \"$title\"" --json number --jq '.[0].number // empty')
          if [ -n "$number" ]; then
            gh issue comment "$number" --body "Failed again: $URL"
          else
            gh issue create --title "$title" --body "First failure: $URL"
          fi
```

**C. Quality of alerts.** For each alert, answer: who reacts, how fast, and what do they do? No answer means: delete it.

## Lab 11.11 Distributed tracing on your computer

Two services, `shop-web` → `shop-api`, with OpenTelemetry. Jaeger shows the traces.

1. ```bash
   cd tracing && docker compose up --build -d
   ```

2. ```bash
   for n in 1 5 20 abc; do curl -s localhost:4000/order/$n; echo; done
   ```

3. Open <http://localhost:16686>, choose the service `shop-web`, and select **Find Traces**.
4. **Compare the traces for 1, 5 and 20 items.** The spans *SELECT price* come one after the other: 20 items take 20 times longer. This is the same N+1 problem as in Lab 11.5, but now you **see** it.
5. **The error.** Open the trace for `abc`. Both services are red. Which one is the origin? Follow the red spans down: the deepest one has the message *items must be a positive integer*.
6. **Broken trace.** In `shop.js` the header `traceparent` is added to `fetch` automatically. See it: add `console.log(req.headers.traceparent)` to the route in the `api` part, build again, and compare it with the trace ID in Jaeger.
7. **Correct the problem:** start all "queries" at once with `Promise.all`, or one query for all items. Measure 20 items again.
8. `docker compose down`

**If no trace appears:** check that `telemetry.js` is loaded **before** the application (`--require`), and that no other program uses port 4000 (`docker compose ps`, `lsof -i :4000`).

**The same in Azure** 💰: `APPLICATIONINSIGHTS_CONNECTION_STRING="<value>" docker compose up -d`. The code then uses the Azure Monitor OpenTelemetry Distro. Look at **Application map** and **Transaction search**. Only the exporter changes; the instrumentation is the same standard.

## Lab 11.12 Application Insights and alerts 💰

1. Use the web app of Lab 7.1. In the portal: Web App → **Application Insights → Turn on** (for Node.js on Linux this adds the agent without a code change).
2. Create traffic with errors: `for i in $(seq 1 200); do curl -s -o /dev/null "https://<app>.azurewebsites.net/price?price=100&percent=$((i % 130))"; done`
3. Look at **Failures**, **Performance**, **Application map** and **Live metrics**. Are the 400 answers failures of the application, or mistakes of the caller?
4. Create the alert rules as code, so that they are reviewed and the same in each environment:

   ```bash
   az deployment group create --name alerts --resource-group rg-az401 --template-file infra/bicep/alerts.bicep --parameters appName=$APP workspaceName=$WS email=<your-address>
   ```

5. **Availability test:** Application Insights → Availability → *Add standard test* for `/healthz`, from 5 locations.
6. The alerts are used in the next two labs.

## Lab 11.13 Azure Copilot Observability Agent 💰 🤖

You need access to Azure Copilot. Chat and investigations need **no** installation. Your own rights apply: the agent sees only what you may see.

**A. Chat**

1. Application Insights → **Logs → Observability Agent** (button in the toolbar).
2. Ask: *"Which requests failed most in the last 24 hours, and what is the P95 for each?"*
3. Open the query that it used. Check the time range, `ItemCount` and the percentile.

**B. Investigation**

1. Cause a real failure (a safe one, in your lab app):

   ```bash
   az webapp config set --name $APP --resource-group rg-az401 --startup-file "node src/missing.js" --query appCommandLine
   ```

2. Send some requests. After some minutes the alert *alert-http-5xx* fires.
3. Azure Monitor → **Alerts** → open it → **Investigate**. Confirm the scope and add information if you have some.
4. **Before you read the result,** write down what you expect. Then check: does it find the time, the symptom **and** the configuration change in the activity log?
5. **Create issue** to keep the result. This needs an Azure Monitor workspace and the role *Issue Contributor*. Without an issue, the chat is gone after 24 hours.
6. The agent **recommends**. It does not repair. Leave the failure for the next lab, or repair it with `--startup-file "node src/server.js"`.

**C. Autonomous operations (preview).** Portal → create an **Observability Agent** resource: region, Azure Monitor workspace in the same region, managed identity with *Monitoring Contributor* for the scope. The agent then groups related alerts into issues by itself. Add custom instructions such as *"The staging slot is not critical"*. Delete the resource after the lab.

## Lab 11.14 Azure SRE Agent 💰 🤖

> **Cost:** the agent is billed for each hour in which it **exists**, also without work, plus usage. Create it, do the lab, and delete it the same day.

**A. Create and configure**

1. You need the right to assign roles (*Role Based Access Control Administrator* or *User Access Administrator*).
2. <https://sre.azure.com> → **Create agent**: subscription, resource group `rg-az401`, name `sre-az401`, a supported region, Application Insights.
3. **Add Azure resources → Resource group → `rg-az401`**. Permission level **Reader**. Do not choose the whole subscription.
4. **Logs:** connect the Application Insights resource of the web app. **Code:** connect the repository.
5. **Knowledge:** upload a short runbook:

   ```markdown
   # Runbook: web app returns 5xx

   1. Check the activity log for configuration changes in the last hour.
   2. Compare the startup command with infra/bicep/webapp.bicep. The correct value is `node src/server.js`.
   3. If a new version was deployed: propose a slot swap back. Do not deploy.
   4. Never change production outside this list. Ask the person on call.
   ```

6. First question: *"Which resources can you see, and what is not healthy?"*

**B. Incident**

1. **Incidents → Triggers & response plans → Connect an incident platform → Azure Monitor.**
2. **Create a response plan**: severity 1, autonomy **Review**. **Check this field:** new plans can have *Autonomous* as the default.
3. Cause the failure of Lab 11.13 B and wait for the alert.

**C. Investigate and resolve**

1. Open the incident. Read the plan, the evidence and the hypotheses. Which hypotheses did it reject, and why?
2. The agent proposes a command and asks for permission. **Check before you approve:**

   | Question | |
   | --- | --- |
   | Is the evidence correct? Open one of the links | |
   | Is it the right resource and slot? | |
   | What happens if the command is wrong, and how do you undo it? | |
   | Is there a safer step? | |

3. Approve. The agent has only *Reader* rights, so it asks to use **your** rights for this step, or it fails. Decide which one you want in production.
4. Verify by yourself: `curl -i https://<app>/healthz`, and the alert is *Resolved*.
5. **Correct the cause, not only the symptom.** A manual change was possible in production. Create a work item: *deployment only by pipeline; resource lock or fewer rights*.
6. Ask the agent for a summary for a post-incident review. Correct it and add it to the work item.

**D. Automate a check:** **Automation → Scheduled task**: *"Every weekday at 08:00: compare the errors of the last 24 hours with the day before. Report only if they are more than 20% higher."*

**E. Delete the agent.** Also delete its role assignments and its managed identity.

**Microsoft's own exercise** with a complete example application is in the [mslearn-devops labs](https://microsoftlearning.github.io/mslearn-devops/).

| | Observability Agent | SRE Agent |
| --- | --- | --- |
| Changes resources | No | Yes, with permission |
| Set-up for a first test | None | Agent, identity, roles |
| Your choice for: "Explain this alert" | | |
| Your choice for: "Restart the service at night after approval" | | |

## Lab 11.15 GitHub Copilot agent logs 🤖

1. Assign a small issue to **Copilot** in `az401-gh`, for example *"Add a test for percent=0 in node-api"*.
2. Open the session in the **Agents** panel, or select **View session** in the pull request. Find: the plan, each command, its result, and where the agent changed its mind.
3. **Commits:** the message of a commit by the cloud agent links to the session. Check it with `gh pr view <number> --json commits --jq '.commits[].messageBody'`.
4. **Review the log for risk:** did it use the network? Was something blocked by the firewall? Did it read files that it did not need?
5. **Organization or enterprise:** Settings → *Audit log*, search `actor:Copilot`. Stream the audit log to your SIEM for long storage.
6. **OpenTelemetry for local clients** (enterprise): an administrator sets `telemetry.enabled`, `telemetry.endpoint` and `telemetry.protocol` in the managed settings. Prompts and answers are **not** recorded at the start. Before you turn this on, answer: who can read them, how long are they kept, and can they contain customer data?
7. **Write a rule for your team:** for how long do you keep session logs, and who checks them after an incident?

## Lab 11.16 Natural language to KQL 🤖

You can use Copilot in Log Analytics, the Observability Agent, or any assistant, with the simulated data of Lab 11.4.

1. **A weak question:** *"Show me slow requests."* Note what the assistant had to guess.
2. **A good question:**

   ```text
   Table AppRequests: TimeGenerated (datetime), Name (string), DurationMs (real), Success (bool),
   AppVersion (string), ItemCount (int, sampling).
   Write KQL: for the last 4 hours, per 30 minutes and AppVersion, only POST /orders:
   number of requests corrected for sampling, failure rate in percent, P95 of DurationMs.
   ```

3. Run the result with `./kql/lab.sh query '…'`, and compare with your own query:

   ```kusto
   AppRequests
   | where TimeGenerated > ago(4h) and Name == "POST /orders"
   | summarize Requests = sum(ItemCount), FailedPct = round(100.0 * sumif(ItemCount, not(Success)) / sum(ItemCount), 1), P95 = round(percentile(DurationMs, 95)) by bin(TimeGenerated, 30m), AppVersion
   | order by TimeGenerated asc
   ```

4. **Checklist for each generated query:** right table and columns; time range and time zone (UTC); `ItemCount`; percentile and not average; are rows lost in the `join`; is the sum plausible when you compare it with a simple `count()`?
5. **Find the mistake.** An assistant gave this answer to *"What is the failure rate?"*:

   ```text
   AppRequests | summarize FailureRate = avg(toint(Success)) * 100
   ```

   <details><summary>Answer</summary>It calculates the <b>success</b> rate, and it ignores sampling.</details>

## Clean up

```bash
./kql/lab.sh stop
```

Delete first what is billed by the hour: **SRE Agent**, Observability Agent resource, App Service plan S1. Then the alert rules, the data collection rule and the workspace.
