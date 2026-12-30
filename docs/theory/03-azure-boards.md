# Module 3 theory: Agile planning with Azure Boards

**Exam area:** Design and implement processes and communications (15–20%)
**Practice this:** [Module 3 labs](../labs/03-azure-boards.md)

## 1. Agile fundamentals

### Values and principles

The Agile Manifesto prefers:

- **Individuals and interactions** over processes and tools
- **Working software** over comprehensive documentation
- **Customer collaboration** over contract negotiation
- **Responding to change** over following a plan

The items on the right still have value; those on the left have more. In practice: deliver small pieces often, get feedback, adapt.

### Scrum

| Roles | Events | Artifacts |
| --- | --- | --- |
| Product Owner: decides *what* and in which order | Sprint (1–4 weeks) | Product backlog |
| Scrum Master: helps the team work well | Sprint planning, daily scrum | Sprint backlog |
| Developers: decide *how* | Sprint review, retrospective | Increment that meets the definition of done |

**Velocity** is the average effort finished per sprint. Use it for forecasting, never to compare teams.

### Kanban

Kanban is a continuous flow with no fixed sprints. Its core practices are: visualise work, **limit work in progress (WIP)**, manage flow, make policies explicit, and improve.

| | Scrum | Kanban |
| --- | --- | --- |
| Cadence | Fixed sprints | Continuous |
| Commitment | Sprint goal | WIP limits |
| Key metric | Velocity, burndown | Cycle time, throughput |
| Changes mid-cycle | Avoided | Any time there is capacity |
| Fits | Product development with planning rhythm | Support, operations, unpredictable demand |

**Little's law:** average cycle time = average WIP ÷ average throughput. Lowering WIP shortens cycle time.

## 2. Work items

A work item tracks one piece of work. Its type decides its fields, states and form.

### Processes

| Level | Basic | Agile | Scrum | CMMI |
| --- | --- | --- | --- | --- |
| Portfolio | Epic | Epic → Feature | Epic → Feature | Epic → Feature |
| Requirement | Issue | **User Story** | **Product Backlog Item** | Requirement |
| Work | Task | Task | Task | Task |
| Defects | Issue | Bug | Bug | Bug |
| Problems | – | Issue | Impediment | Issue, Risk, Review, Change Request |
| Estimate field | Effort | Story Points | Effort | Size |

Agile states: `New → Active → Resolved → Closed`. Scrum PBI states: `New → Approved → Committed → Done`.

Every state belongs to a **state category**: Proposed, In Progress, Resolved, Completed, Removed. Reports use the category, so custom states still count correctly if mapped to the right one.

### Writing good items

> As a **shopper**, I want **to save my cart** so that **I can finish later**.

Acceptance criteria in *Given / When / Then* form make stories testable, and also give an AI agent a clear definition of done. **INVEST** describes a good story: Independent, Negotiable, Valuable, Estimable, Small, Testable.

### Links

| Link type | Meaning |
| --- | --- |
| Parent / Child | Hierarchy |
| Predecessor / Successor | Order dependency |
| Related | Loose association |
| Tests / Tested By | Test case to requirement |
| Branch, Commit, Pull Request, Build | Development links |

## 3. Areas, iterations and teams

- **Area path** groups work by product or team: `Shop\Payments`.
- **Iteration path** groups work by time: `Shop\Release 1\Sprint 3`.
- A team selects which areas it owns and which iterations it uses. This decides what appears on its backlog.

If an item does not show on a backlog, check in this order: area path, iteration, work item type, and whether a parent or child of the same type is hiding it.

## 4. Backlogs, sprints and boards

| Tool | Purpose |
| --- | --- |
| Product backlog | Ordered list of requirements; forecast with velocity |
| Portfolio backlogs | Epics and Features |
| Sprint backlog and **taskboard** | Tasks for one sprint, moved through task states |
| **Kanban board** | Flow of requirements through columns |
| Capacity | Hours per person per day, minus days off, compared with remaining work |
| Delivery Plans | Several teams on one calendar, with dependencies |

Do not confuse the two boards: the **taskboard** belongs to a sprint and shows tasks; the **Kanban board** is continuous and shows stories.

Board features to know: columns with **WIP limits**, **split columns** (Doing/Done), definition of done per column, **swimlanes** (for example *Expedite*), card styles and rules, and annotations that show linked pull requests on the card.

## 5. Customizing work item types and workflows

System processes are locked. To customize:

1. Create an **inherited process** from a system process.
2. Add fields, change the form, add states or rules, create work item types, add portfolio levels.
3. Change the project to the inherited process.

You can test on a separate project first. You cannot delete inherited system states, only hide them. A **rule** has conditions and actions, for example: *when state changes to Resolved, make "Root cause" required*.

Customize only when a decision or report needs it. Every extra required field has a cost.

## 6. Queries and WIQL

| Query type | Returns |
| --- | --- |
| Flat list | Items that match |
| Work items and direct links | Items with one level of links |
| Tree | Parent/child hierarchy |

WIQL is the SQL-like language behind queries:

```sql
SELECT [System.Id], [System.Title], [System.State]
FROM WorkItems
WHERE [System.TeamProject] = @project
  AND [System.WorkItemType] = 'Bug'
  AND [System.State] <> 'Closed'
  AND [System.ChangedDate] < @today - 14
ORDER BY [Microsoft.VSTS.Common.Priority]
```

Useful macros: `@me`, `@today`, `@project`, `@currentIteration`. Operators such as `WAS EVER` look into history. **WIQL returns current state and lists. For trends over time, use Analytics (OData).**

## 7. AI-assisted work item management

| Tool | Use |
| --- | --- |
| Azure DevOps MCP server | Create, search, update and link items in natural language from your IDE |
| **Create a pull request with GitHub Copilot** on the work item form | Sends the item to the Copilot cloud agent, which opens a draft PR and reports progress on the item |
| Azure DevOps plugin in Copilot Cowork | Backlog review, bug triage, turning documents into work items |

The Copilot option on the form needs a **GitHub** repository connected with **GitHub App** authentication. Azure Repos and PAT connections are not supported for it.

Good practice: let AI draft, let a person decide priority and acceptance. Check for duplicates before bulk creation, and never let an agent close items without a rule you wrote.

## 8. Traceability and flow of work

### Structuring the flow

| Phase | Item or artifact | Evidence |
| --- | --- | --- |
| Plan | Epic, Feature, Story with acceptance criteria | Approved story |
| Build | Branch, commit, PR | Linked `AB#id`, passing checks, coverage |
| Deploy | Run, environment, approval | Deployment record per environment |
| Operate | Alert, incident, bug | Telemetry linked back to a bug |

```mermaid
flowchart LR
  S[Story AB#42] --> C[Commit] --> PR[Pull request] --> B[Build + tests] --> D[Environment: production]
  D --> A[Alert] --> BUG[Bug linked to story] --> S
```

From any point you should be able to answer: *Why was this line changed? Which release contains it? Which requirement does this failing test cover?*

### Feedback cycles and notifications

| Cycle | Length | Channel |
| --- | --- | --- |
| Local test, Copilot review | Seconds to minutes | IDE |
| CI on a pull request | Minutes | PR status |
| Deployment and smoke test | Minutes to hours | Teams channel |
| Production telemetry | Continuous | Alerts to on-call |
| Users and business | Days to weeks | Review, backlog |

Azure DevOps notifications can be set at personal, team, project and organization level. Send actionable events to people, and everything else to a channel or dashboard. Noise causes people to ignore real alerts.

Use a **notification subscription** for email, the **Teams app** for channels, and a **service hook** to trigger another system.

### Quality traceability

- Link **test cases** to stories with *Tested By* to see requirement coverage.
- File bugs from a failed test so the build, steps and result are attached.
- Decide how teams manage bugs: with requirements, with tasks, or not on the backlog (team setting).

## 9. Success metrics for DevOps

Start from the business goal, then choose a metric that a team can influence.

| Business KPI | Area | Metric | Source |
| --- | --- | --- | --- |
| Faster time to market | Planning | Lead time, cycle time | Boards Analytics |
| Predictable delivery | Development | PR size and age, work in progress | Repos, Boards |
| Fewer customer defects | Testing | Escaped defects, pass rate, coverage | Test results, bugs |
| Frequent safe releases | Delivery | Deployment frequency, change failure rate | Pipelines, environments |
| Reliable service | Operations | Availability against SLO, recovery time | Azure Monitor |
| Lower risk | Security | Open critical alerts, mean time to remediate | Advanced Security, Defender |

**Lead time** starts when an item is *created*. **Cycle time** starts when work *begins* (moves to In Progress). Both end at Completed. DORA "lead time for changes" is different: commit to production.

Good metrics are few, trended and tied to action. **Goodhart's law:** a measure that becomes a target stops being a good measure. Never use these metrics to rank individuals.

### Querying metrics with AI-assisted tools

| Question type | Tool |
| --- | --- |
| "Which stories are blocked?" | WIQL, or MCP in natural language |
| "Cycle time per week for 6 months" | Analytics OData, Power BI, dashboard widgets |
| "Why did cycle time rise?" | MCP assistant that reads items and PRs, with a person checking |

An AI assistant can write the OData or WIQL for you. Always run the query and compare a few rows by hand. A model that calculates averages itself from a long list can be wrong; a query is not.

## 10. Exam cues

- "Trend over time" → **Analytics**. "List of items now" → **WIQL query**.
- "Teams on different sprints, one timeline" → **Delivery Plans**.
- "Add a required field when a bug is resolved" → **inherited process** with a **rule**.
- "Reduce cycle time" → lower **WIP limits**.
- "Assign a work item to Copilot" → GitHub repository + GitHub App connection.
- "Urgent items must skip the queue" → **swimlane** (Expedite).

## 11. Check yourself

1. A team's stories do not appear on its backlog. What do you check first?
2. What is the difference between lead time and cycle time?
3. Why are custom states mapped to a state category?
4. When is a service hook better than a notification?

<details><summary>Answers</summary>

1. The area path and iteration selected for the team.
2. Lead time starts at creation; cycle time starts when work begins.
3. So backlogs, boards and reports know what the state means.
4. When a system, not a person, must react to the event.
</details>

## Sources

- [About processes and process templates](https://learn.microsoft.com/en-us/azure/devops/boards/work-items/guidance/choose-process)
- [Cumulative flow, lead time and cycle time](https://learn.microsoft.com/en-us/azure/devops/report/dashboards/cumulative-flow-cycle-lead-time-guidance)
- [WIQL syntax](https://learn.microsoft.com/en-us/azure/devops/boards/queries/wiql-syntax)
- [Use GitHub Copilot with Azure Boards](https://learn.microsoft.com/en-us/azure/devops/boards/github/work-item-integration-github-copilot)
