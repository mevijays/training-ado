# Module 11 theory: Monitoring and instrumentation with AI agents

**Exam area:** Implement an instrumentation strategy (15–20%)
**Practice this:** [Module 11 labs](../labs/11-monitoring-and-ai-agents.md)

## 1. Two things to monitor

| | The delivery platform | The workload |
| --- | --- | --- |
| Question | Is our delivery process healthy? | Is our service healthy? |
| Data | Work items, runs, tests, deployments, audit events | Metrics, logs, traces |
| Tools | Azure DevOps dashboards and Analytics, GitHub Insights | Azure Monitor, Application Insights, SRE Agent |

## 2. Dashboards and widgets

A dashboard belongs to a team or to the project. Design it for one audience and one decision.

| Widget | Shows |
| --- | --- |
| **Cumulative Flow Diagram** | Work in each state over time. A band that grows wider is a bottleneck |
| **Lead Time** | Created → completed |
| **Cycle Time** | Started → completed |
| Burndown / Burnup | Remaining or finished work |
| Velocity | Work completed per sprint |
| Build History, Deployment status | Pipeline results |
| Test Results Trend | Pass rate and duration |
| Query tile / Chart for work items | Number or chart from a saved query |

In control charts, dots far above the average are worth a conversation.

### Time to recovery

There is no single built-in widget. Choose a definition and calculate it:

- from **incidents**: resolved time − start time (Azure Monitor alerts, ServiceNow, bugs with a tag), or
- from **deployments**: time from a failed production deployment to the next successful one.

### Analytics and OData

Analytics is the reporting store of Azure DevOps. Query it with OData:

```text
https://analytics.dev.azure.com/{org}/{project}/_odata/v4.0-preview/PipelineRuns?
  $apply=filter(CompletedDate ge 2026-12-01Z)
  /groupby((Pipeline/PipelineName),
    aggregate($count as Runs, SucceededCount with sum as Passed, FailedCount with sum as Failed))
```

Entity sets include `WorkItems`, `WorkItemSnapshot`, `PipelineRuns`, `PipelineRunActivityResults`, `TestResultsDaily`. Use Power BI for reports over several projects.

## 3. Analyzing pipeline and test results

| Report | Use |
| --- | --- |
| Pipeline pass rate | Which stage or task fails most? |
| Pipeline duration | Which step uses the time? Look at the 80th percentile, not only the average |
| Test failures | Which tests fail most often? Are they flaky? |
| Stages view and environment history | Which version is where? |

## 4. Azure Monitor and Log Analytics integration

```mermaid
flowchart LR
  ADO[Azure DevOps audit stream] --> LA[(Log Analytics)]
  P[Pipelines: custom logs through the Logs Ingestion API] --> LA
  GH[GitHub: audit log streaming, webhooks, OpenTelemetry] --> LA
  APP[App: OpenTelemetry] --> AI[Application Insights] --> LA
  LA --> AL[Alerts] & WB[Workbooks] & AG[AI agents]
```

| Integration | How |
| --- | --- |
| Azure DevOps **audit** → Log Analytics | Organization settings → Auditing → Streams. Table `AzureDevOpsAuditing`. Needs an Entra-backed organization. Uses Entra authorization for the workspace |
| Pipeline data → Log Analytics | Service hook or pipeline step → Logs Ingestion API with a data collection rule |
| Azure Monitor → pipeline | **Query Azure Monitor alerts** check stops a deployment |
| Pipeline → Application Insights | **Release annotation** marks a deployment on charts |
| Alert → work item or issue | Action group with webhook, Logic App or ITSM |
| GitHub **audit log** → Azure | Audit log streaming to Event Hubs or Blob (Enterprise) |

Application Insights resources are **workspace-based**: the data is stored in a Log Analytics workspace.

## 5. GitHub insights and charts

| Feature | Shows |
| --- | --- |
| Repository → **Insights** | Pulse, contributors, traffic, dependency graph |
| **Actions metrics** | Usage (minutes) and performance (run time, queue time, failure rate) |
| **Projects → Insights** | Current charts (now) and historical charts (over time, such as burn-up) |
| Organization insights, Copilot metrics | Adoption and usage, also through the REST API |

Charts in Projects are configured with layout, X axis, group by, Y axis and filter.

## 6. Alerts for pipeline events

| Need | Azure Pipelines | GitHub Actions |
| --- | --- | --- |
| Personal email | Notification subscription | Notification settings |
| Team channel | Azure Pipelines app for Teams | GitHub app for Teams |
| Another system | **Service hook** (*Build completed*, *Run stage state changed*) | **Webhook** (`workflow_run`) |
| Only on failure | Filter on status | A workflow with `workflow_run` and `if: conclusion == 'failure'` |

A good alert is **actionable**, has an owner and a runbook, and is rare. Route the rest to a dashboard.

## 7. Azure Monitor foundations

| Signal | Characteristics | Store |
| --- | --- | --- |
| **Metrics** | Numbers, near real time, cheap | Metrics store |
| **Logs** | Detailed records, searched with KQL | Log Analytics |
| **Traces** | The path of a request over services | Application Insights |
| **Events / changes** | What changed and when | Activity log, Change Analysis |

Alert rule types: metric (static or **dynamic threshold**), log search, activity log, and Prometheus. **Action groups** define who or what is notified; **alert processing rules** suppress or change notifications, for example during maintenance.

**SLI → SLO → error budget:** an SLI is a measurement (99.95% of requests succeeded), an SLO is the target (99.9%), and the error budget is the difference. When the budget is used up, reliability work comes before features.

## 8. Azure Copilot Observability Agent

An AI companion **inside Azure Monitor** for exploring telemetry and investigating problems.

| Capability | Description | Set-up |
| --- | --- | --- |
| **Chat with your data** | Ask questions about logs and metrics of one resource; also drafts KQL | None. Uses your own Azure permissions |
| **Deep investigation** | Starts from an alert or a time range, correlates application, infrastructure and platform signals, and writes a report | None |
| **Issues** (preview) | Save an investigation and share it | Azure Monitor workspace |
| **Autonomous operations** (preview) | Correlates alerts in the background and creates issues | An **Observability Agent resource** (`Microsoft.Monitor/observabilityAgents`) with a managed identity and scope |

- **Custom instructions** are stored on the agent resource, for example which services belong together.
- It does **not** change your environment: it does not restart or reconfigure resources. People decide.
- It requires access to Azure Copilot in the tenant. Usage is charged; a single deep investigation has an upper limit of credits.

## 9. Azure SRE Agent

An agent for **operations**: it investigates incidents, finds the probable cause, and can propose or perform a fix.

| Concept | Meaning |
| --- | --- |
| Portal | `https://sre.azure.com` |
| Identity | User-assigned **managed identity**, created with the agent |
| Scope | Resource groups you assign. Without them it has **no access** |
| **Permission level** | *Reader* (diagnose; asks for temporary rights to act) or *Privileged* (contributor roles) |
| **Run mode** | *Review* (default; proposes and waits) or *Autonomous* (acts and reports) |
| Response plan | Which incidents it handles and how |
| Connections | Azure Monitor alerts, PagerDuty, ServiceNow; GitHub and Azure DevOps; Teams, Outlook; MCP servers |
| Skills, custom agents, Python tools | Extensions for your environment |
| **Hooks** | Checkpoints after a tool is used or before the agent stops, to block or validate |
| Billing | Azure Agent Units: a fixed charge while the agent **exists**, plus usage. Delete it after a lab |

**Permissions and run mode are separate, and both must allow an action.** Permissions decide what the agent *can reach*; run mode decides whether it must *ask*. Only *SRE Agent Administrators* can approve.

### Investigate and resolve an issue raised by the agent

1. Read the summary: what happened, when, impact.
2. **Check the evidence.** Open the query or metric behind each claim.
3. Check the timeline: which deployment or change came just before?
4. Decide: approve, change or reject the proposed action.
5. Verify recovery with telemetry, not only with the agent's message.
6. Fix the **cause** in code or IaC through a PR. A fix made directly in Azure disappears at the next deployment.
7. Save what was learned as a runbook or skill.

### Observability Agent or SRE Agent?

| | Observability Agent | SRE Agent |
| --- | --- | --- |
| Place | Azure Monitor in the portal | Own portal and resource |
| Focus | **Understand** telemetry | **Handle** incidents from start to end |
| Changes resources | No | Yes, with permission and approval |
| Connected tools | Azure Monitor | Monitoring, incident, source control, chat, MCP |
| Set-up | None for chat and investigation | Create, assign scope, connect |
| Choose when | "Why did latency rise at 10:00?" | "When this alert fires, investigate and prepare a fix" |

Introduce autonomy step by step: read-only → review mode → autonomous for one safe, repeated action in non-production → production with hooks.

## 10. Infrastructure performance

| Resource | Metric | Warning sign | First questions |
| --- | --- | --- | --- |
| **CPU** | Percentage CPU | Above 80% for a long time | More traffic or a new version? |
| **Memory** | Available memory | Steady decrease | Leak? Limits too low? `OOMKilled`? |
| **Disk** | IOPS and bandwidth consumed %, queue depth, free space | Close to 100% | Disk or VM limit? |
| **Network** | Bytes in/out, dropped packets, SNAT port use | Drops, connection failures | Reuse of connections? NSG? |

**USE method** for resources: Utilization, Saturation, Errors. **RED method** for services: Rate, Errors, Duration.

A VM gives host metrics by default. Memory and disk details inside the guest need the **Azure Monitor Agent** and a data collection rule (VM insights). AKS uses Container insights and managed Prometheus.

## 11. Application performance

The recommended way to instrument is the **Azure Monitor OpenTelemetry Distro**. Some services offer auto-instrumentation without code changes.

| Table (workspace) | Classic name | Content |
| --- | --- | --- |
| `AppRequests` | `requests` | Incoming calls |
| `AppDependencies` | `dependencies` | Outgoing calls: SQL, HTTP |
| `AppExceptions` | `exceptions` | Errors |
| `AppTraces` | `traces` | Log messages |
| `AppMetrics` | `customMetrics` | Custom numbers |
| `AppEvents` | `customEvents` | Business events |

Look at **percentiles**: an average of 200 ms can hide that 5% of users wait 6 seconds (P95).

Tools: Application map, Failures, Performance, Live metrics, Availability tests, Smart detection. **Sampling** reduces cost; counts are corrected with `ItemCount`.

## 12. Distributed tracing

A **trace** is the full path of one request; a **span** is one operation in it. The W3C `traceparent` header carries the ID between services.

| Term | In Application Insights |
| --- | --- |
| Trace ID | `OperationId` |
| Span ID | `Id` |
| Parent span | `ParentId` |
| Service name | `AppRoleName` |

In the **end-to-end transaction** view, look for: the longest bar, many small calls in sequence (N+1 queries), gaps without a span (missing instrumentation), and the *first* error rather than the last. If the trace breaks between services, the header is not being passed on.

## 13. GitHub Copilot agent logs

| Need | Source |
| --- | --- |
| What did the agent do and why? | **Session log**: agents panel, or the link in each agent commit |
| Who used agents in the enterprise? | Agent sessions view, **audit log** (`actor:Copilot`) |
| Long-term storage | Audit log streaming; events for agent sessions are in public preview for some enterprise types |
| Usage and cost | Copilot usage metrics API, billing reports |
| Detailed telemetry from clients | **OpenTelemetry** export, set in enterprise managed settings |

For OpenTelemetry, content capture (prompts, responses, tool data) is **off** by default. Turn on only what you need: it can contain source code and secrets. Send it to an approved collector, limit access, and set a retention time.

## 14. Querying logs

### Basic KQL

A query is a table followed by operators joined with `|`.

| Operator | Purpose | SQL equivalent |
| --- | --- | --- |
| `where` | Filter rows | `WHERE` |
| `project` | Choose columns | `SELECT` |
| `extend` | Add a calculated column | – |
| `summarize … by` | Aggregate | `GROUP BY` |
| `bin(TimeGenerated, 5m)` | Group time | – |
| `join`, `union` | Combine tables | `JOIN`, `UNION ALL` |
| `top`, `order by` | Sort | `ORDER BY` |
| `render` | Draw a chart | – |

```kusto
AppRequests
| where TimeGenerated > ago(24h)
| summarize Requests = sum(ItemCount),
            FailedPct = round(100.0 * sumif(ItemCount, Success == false) / sum(ItemCount), 2),
            P95ms = percentile(DurationMs, 95)
    by bin(TimeGenerated, 15m)
| render timechart
```

**Speed tips:** filter on time first, use `has` instead of `contains`, and select only the columns you need.

### Natural language

Copilot in Log Analytics and the Observability Agent write KQL from a question. Give the table, time range and the exact measure. Then **read the query**: time zone, filter, sampling (`ItemCount`), average or percentile. AI makes writing fast; you are still responsible for the result.

## 15. Exam cues

- "Find the bottleneck in the flow of work" → **Cumulative Flow Diagram**.
- "Stop deployment while alerts are active" → **Query Azure Monitor alerts** check.
- "Send Azure DevOps audit events to a SIEM" → **audit streaming**.
- "AI asks for approval before changing Azure" → SRE Agent in **Review** mode.
- "Agent investigates but cannot reach the resource" → missing **role / resource group scope**, not run mode.
- "Ask about logs with no set-up" → **Observability Agent** chat.
- "Correlate alerts automatically" → **Observability Agent resource** (autonomous operations).
- "Follow one request over several services" → **distributed tracing**, `OperationId`.
- "Why did Copilot change this line?" → **session log** linked from the commit.

## 16. Check yourself

1. What is the difference between permission level and run mode in SRE Agent?
2. A CFD band "In review" grows every week. What does it mean?
3. Why use `sum(ItemCount)` instead of `count()`?
4. The SRE Agent fixed an app setting. What must you still do?

<details><summary>Answers</summary>

1. The permission level decides what it can access; the run mode decides whether it must ask first.
2. Work arrives at review faster than it leaves. Review is the bottleneck.
3. With sampling, one stored row can represent several requests.
4. Put the change in code or IaC, or the next deployment will undo it.
</details>

## Sources

- [Azure SRE Agent overview](https://learn.microsoft.com/en-us/azure/sre-agent/overview) and [run modes](https://learn.microsoft.com/en-us/azure/sre-agent/run-modes)
- [Azure Copilot Observability Agent](https://learn.microsoft.com/en-us/azure/azure-monitor/aiops/observability-agent-overview)
- [Audit streaming](https://learn.microsoft.com/en-us/azure/devops/organizations/audit/auditing-streaming)
- [Monitoring agentic activity](https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-enterprise/manage-agents/monitor-agentic-activity)
- [KQL quick reference](https://learn.microsoft.com/en-us/kusto/query/kql-quick-reference)
