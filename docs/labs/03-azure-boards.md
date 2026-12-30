# Module 3 labs: Agile planning with Azure Boards

**Theory:** [Module 3](../theory/03-azure-boards.md) · **Before you start:** [Lab 0](00-setup.md) and [Lab 1.3](01-introduction-to-devops.md#lab-13-teams-areas-and-iterations)

| Lab | Topic | Time |
| --- | --- | --- |
| 3.1 | Work items and hierarchy | 20 min |
| 3.2 | Bulk import from CSV | 10 min |
| 3.3 | Backlog, sprint and capacity | 25 min |
| 3.4 | Kanban board with WIP limits | 20 min |
| 3.5 | Customize the process | 25 min |
| 3.6 | Queries and WIQL | 20 min |
| 3.7 | 🤖 AI-assisted work items | 25 min |
| 3.8 | Notifications and feedback | 15 min |
| 3.9 | Traceability: plan, build, deploy, operate | 25 min |
| 3.10 | Quality traceability with bugs and tests | 20 min |
| 3.11 | Metrics with Analytics | 20 min |
| 3.12 | 🤖 Metrics with an AI assistant | 15 min |

## Lab 3.1 Work items and hierarchy

**Goal:** epic → feature → story → task, with links.

```bash
new() { az boards work-item create --type "$1" --title "$2" --query id -o tsv; }
child() { az boards work-item relation add --id "$2" --relation-type parent --target-id "$1" --query id -o tsv; }
EPIC=$(new Epic "Online shop"); FEAT=$(new Feature "Checkout"); STORY=$(new "User Story" "Pay by card"); TASK=$(new Task "Create payment form"); BUG=$(new Bug "Total is wrong with 100% discount")
child $EPIC $FEAT; child $FEAT $STORY; child $STORY $TASK; child $STORY $BUG
echo "epic $EPIC, feature $FEAT, story $STORY, task $TASK, bug $BUG"
```

Fill in the story. Good acceptance criteria are also good instructions for an AI agent:

```bash
az boards work-item update --id $STORY --state Active --fields "Microsoft.VSTS.Scheduling.StoryPoints=5" "Microsoft.VSTS.Common.AcceptanceCriteria=<b>Given</b> a full cart <b>when</b> I pay with a valid card <b>then</b> I see an order number" --discussion "Agreed in refinement" --query "{id:id,state:fields.\"System.State\"}" -o table
```

**In the portal:** open the epic and expand the tree in **Boards → Backlogs → Epics** with *View options → Parents*.

**Expected result:** Online shop → Checkout → Pay by card → task and bug.

**Question:** the epic is still *New* although a story is *Active*. Is that a problem? States do not roll up automatically. You can create a team automation rule: **Board → settings (gear) → Automation rules**.

## Lab 3.2 Bulk import from CSV

1. Save as `stories.csv`:

   ```text
   Work Item Type,Title,Priority,Story Points,Tags
   User Story,Save card for later,2,3,checkout
   User Story,Show delivery date,1,2,checkout
   User Story,Send order email,2,3,notifications
   User Story,Cancel an order,3,5,orders
   ```

2. **Boards → Queries → Import Work Items** → choose the file → **Import**.
3. The rows are not saved yet. Check them, then **Save items**.

Larger samples: [workitems-demo.csv](../workitems-demo.csv) and [azure_devops_ecommerce_agile_backlog.csv](../azure_devops_ecommerce_agile_backlog.csv).

**Update in bulk:** export a query to CSV, change it, keep the `ID` column, and import it again.

## Lab 3.3 Backlog, sprint and capacity

1. **Order:** Boards → Backlogs → *Stories*. Drag the stories into priority order.
2. **Forecast:** View options → **Forecasting** on. Enter a velocity of 8. Lines show what fits in each sprint.
3. **Plan:** View options → **Planning**. Drag stories to *Sprint 1*.
4. **Tasks:** Boards → Sprints → Sprint 1 → *Taskboard*. Add two tasks to each story and set *Remaining Work* (4, 6 …).
5. **Capacity:** *Capacity* tab. Set 6 hours per day for yourself, activity *Development*, and one day off.
6. Turn on **Work details** in the backlog view. The bar turns red when you plan more than your capacity.
7. **Goal:** add a sprint goal with **Set sprint goal** or in the team wiki.
8. **Daily work:** move tasks on the taskboard and reduce *Remaining Work*. Open the **burndown** in the header.

**Simulate a real problem:** one person is ill for 3 days. Change the capacity and decide which story leaves the sprint. Move it to *Sprint 2*.

## Lab 3.4 Kanban board with WIP limits

1. Boards → Boards → **Board settings** (gear).
2. **Columns:** set them to *New, Ready (WIP 5), Development (WIP 2, split into Doing and Done), Review (WIP 2), Closed*. Map each to a state.
3. Add a **definition of done** to *Review*: "Pull request merged, tests pass, demo seen by product owner".
4. **Swimlanes:** add **Expedite** at the top. Add a swimlane rule: *Priority = 1*.
5. **Card styles:** *Tag contains blocked* → red.
6. **Card fields and annotations:** show story points; turn on *Pull requests* and *GitHub* annotations.

**Experience the limit:** move 3 cards to *Development*. The counter turns red. Azure Boards warns you but does **not** stop you. The team decides: finish something first.

**Bugs:** Board settings → *Working with bugs* → choose *Bugs are managed with requirements* and see where bugs appear now.

## Lab 3.5 Customize the process

**Goal:** a required field and a new state.

You need permission to edit processes in the organization.

1. **Organization settings → Process → Agile → ⋯ → Create inherited process** → name `Agile Labs`.
2. Open it → **Bug**:
   - *New field*: `Root cause`, type **Picklist (string)**: Code, Configuration, Requirement, Infrastructure.
   - *States* → **New state** `Waiting for customer`, category **In Progress**.
   - *Rules* → **New rule** "Root cause is needed": *When* `State` changes to `Resolved` *then* make required `Root cause`.
3. **New work item type** `Risk`, with a field `Probability` (integer).
4. Change the project: **Process → Agile → Projects → az401-labs → ⋯ → Change process** → `Agile Labs`.

**Test:**

```bash
az boards work-item update --id $BUG --state Active --query id -o tsv && az boards work-item update --id $BUG --state Resolved
```

**Expected result:** the second update fails, because *Root cause* is required. Set it in the form and try again.

**Think:** why did you give the new state the category *In Progress*? Cycle time counts from the first *In Progress* state.

## Lab 3.6 Queries and WIQL

1. **Editor:** Boards → Queries → New query: *Work Item Type = Bug*, *State <> Closed*. Save as *Shared Queries / Open bugs*. Open the **Charts** tab and add a pie chart by state.
2. **Tree query:** change the type to *Tree of work items* and find features that have no active story.
3. **Not updated for two weeks:**

   ```bash
   az boards query --wiql "SELECT [System.Id],[System.Title],[System.State],[System.ChangedDate] FROM WorkItems WHERE [System.TeamProject] = '$ADO_PROJECT' AND [System.State] = 'Active' AND [System.ChangedDate] < @today - 14" --output table
   ```

4. **Stories without a parent.** WIQL has a field for this:

   ```bash
   az boards query --wiql "SELECT [System.Id],[System.Title] FROM WorkItems WHERE [System.TeamProject] = '$ADO_PROJECT' AND [System.WorkItemType] = 'User Story' AND [System.Parent] = ''" --output table
   ```

5. **History:** items that were ever *Resolved* but are not closed:

   ```bash
   az boards query --wiql "SELECT [System.Id],[System.Title],[System.State] FROM WorkItems WHERE [System.TeamProject] = '$ADO_PROJECT' AND [System.State] EVER 'Resolved' AND [System.State] <> 'Closed'" --output table
   ```

   > `@project` works in the portal. In `az boards query` it has no value and returns **no rows without an error**, so the project name is written out.

6. Save the open-bugs query ID. You will use it as a release gate in [Lab 7.4](07-deployments-and-iac.md#lab-74-release-gates-and-checks). The ID is in the address of the query.

## Lab 3.7 AI-assisted work items 🤖

You need the MCP server from [Lab 1.8](01-introduction-to-devops.md#lab-18-first-contact-with-an-mcp-server-).

**A. From meeting notes to a backlog.** In agent mode:

```text
Here are notes from a meeting:
"Customers want to track their parcel. Support needs to see the same status.
Some customers asked for SMS, but we decided email is enough for now."

For the project az401-labs:
1. Search for existing work items about delivery or tracking first.
2. Propose a feature with user stories and Given/When/Then acceptance criteria.
3. Show me the proposal as a table. Do not create anything until I say "create".
```

Check: did it leave SMS out? Did it search first? Then answer `create`.

**B. Improve a weak story:**

```text
Read work item <id>. Which acceptance criteria are missing or cannot be tested?
Suggest a better version, but do not change the item.
```

**C. Find duplicates:**

```text
Compare all open stories in az401-labs. List pairs that could be duplicates, with a reason and your confidence.
```

**D. Give a work item to Copilot.** Requires a GitHub repository connected to Boards ([Lab 4.10](04-collaboration-docs-mcp.md#lab-410-azure-boards-and-github)) with the GitHub App, and a paid Copilot plan.

1. Open a small, clear story.
2. Select the **GitHub icon → Create a pull request with GitHub Copilot**.
3. Choose the repository and branch, and add instructions.
4. The status appears on the item and the board card. When the draft is ready, review it as you would review a colleague's.

**Reflect:** which of the created items did you have to correct? Improve the prompt or `AGENTS.md` accordingly.

## Lab 3.8 Notifications and feedback

1. **Personal:** User settings → Notifications → *New subscription* → **Work → A work item is changed**. Filter: *Assigned to = @Me* **and** *State changes*.
2. **Team:** Project settings → Notifications → *API team* → **Build → A build fails**. Filter: branch `refs/heads/main`. Deliver to the team.
3. **Turn off noise:** disable one default subscription that you never read.
4. **Test:** break the build from [Lab 1.5](01-introduction-to-devops.md#lab-15-see-the-devops-loop-once-end-to-end) on `main` and check the email.

Fill in the table for your own team:

| Event | Who must act? | How fast? | Channel |
| --- | --- | --- | --- |
| Build on `main` failed | Author | 10 minutes | |
| Production alert | On-call | Immediately | |
| Approval waiting | Approver | Same day | |
| Story finished | Nobody | – | Dashboard only |

## Lab 3.9 Traceability: plan, build, deploy, operate

**Goal:** follow one change through all phases.

1. **Plan:** create a story "Show version on the home page".
2. **Build:** branch from the story, commit with `#<id>`, complete the pull request.
3. **Deploy:** save this pipeline. It uses environments but deploys nothing real:

   ```yaml
   # file: pipelines/trace.yml
   trigger: none

   pool:
     vmImage: ubuntu-latest

   stages:
     - stage: Build
       jobs:
         - job: Package
           steps:
             - script: |
                 mkdir -p out
                 git log -1 --format='%H %s' > out/build-info.txt
                 cat out/build-info.txt
               displayName: Record the commit
             - publish: out
               artifact: drop

     - stage: Test
       jobs:
         - deployment: DeployTest
           environment: trace-test
           strategy:
             runOnce:
               deploy:
                 steps:
                   - script: cat $(Pipeline.Workspace)/drop/build-info.txt
                     displayName: Simulated deployment

     - stage: Production
       jobs:
         - deployment: DeployProduction
           environment: trace-production
           strategy:
             runOnce:
               deploy:
                 steps:
                   - script: cat $(Pipeline.Workspace)/drop/build-info.txt
                     displayName: Simulated deployment
   ```

4. Create the two environments, then create and run the pipeline:

   ```bash
   ./scripts/create-environments.sh trace-test trace-production
   ```

   ```bash
   az pipelines create --name lab-trace --repository az401-app --repository-type tfsgit --branch main --yml-path pipelines/trace.yml
   ```

5. Open **Pipelines → Environments → trace-production**. Select the deployment → **Changes** and **Work items**.
6. **Operate:** simulate an incident:

   ```bash
   az boards work-item create --type Bug --title "Version missing after release" --description "Seen in trace-production, run $(az pipelines runs list --pipeline-ids $(az pipelines show --name lab-trace --query id -o tsv) --top 1 --query '[0].buildNumber' -o tsv)" --query id -o tsv
   ```

   Link the bug to the story with *Related*.

**Check:** starting only from the bug, can you find the commit that caused it? Write down each click.

## Lab 3.10 Quality traceability with bugs and tests

**Goal:** know which requirement has no test.

*Test Plans* features need Basic + Test Plans or a trial (Organization settings → Billing → *Basic + Test Plans* → start trial).

1. On a story on the **board**, select **⋯ → Add test**. Name it "Pay with a valid card". This creates a test plan, a suite for the story and a test case with a *Tested By* link.
2. Open the test case and add steps with expected results.
3. Run it from the board: **⋯ → Run test**. Mark a step as failed and select **Create bug**.
4. Look at the bug: steps, result and a link to the test case are filled in.
5. Find stories without tests: new query, *Work items and direct links*, top level *User Story*, filter for linked items *Tested By*, option **Only return items that do not have matching links**.
6. **Connect an automated result:** in a run, open **Tests** → select a test → **Link → Requirement** → choose the story. On the dashboard the widget *Requirements quality* shows the pass rate for each story.

## Lab 3.11 Metrics with Analytics

1. **From business goal to metric.** Fill in one row for each area:

   | Goal of the business | Area | Metric | Source | Target |
   | --- | --- | --- | --- | --- |
   | New features sooner | Planning | Cycle time of stories | Analytics | < 5 days |
   | | Development | Pull request age | Repos | |
   | | Testing | Failed tests on `main` | Pipelines | |
   | | Delivery | Deployments per week | Environments | |
   | | Operations | Time to recovery | Azure Monitor | |
   | | Security | Age of critical alerts | Advanced Security | |

2. **Get the numbers:**

   ```bash
   ./scripts/analytics.sh $ADO_ORG $ADO_PROJECT 90
   ```

   If your organization is not connected to Entra ID, first set `AZURE_DEVOPS_EXT_PAT` in the terminal to a token with the scope *Analytics (Read)*.

3. **Read the query** in the script. The same address works in a browser where you are signed in:

   ```text
   https://analytics.dev.azure.com/{org}/{project}/_odata/v4.0-preview/WorkItems?$filter=WorkItemType eq 'User Story' and StateCategory eq 'Completed'&$select=WorkItemId,Title,LeadTimeDays,CycleTimeDays&$orderby=CycleTimeDays desc&$top=10
   ```

4. Look at the slowest story. Open its **History** and find where it waited. This conversation is worth more than the average.

**No data?** Close some stories first. Analytics is updated within a few minutes.

## Lab 3.12 Metrics with an AI assistant 🤖

```text
Use the Azure DevOps tools for the project az401-labs.
1. List the user stories closed in the last 30 days with created date, activated date and closed date.
2. Calculate the cycle time for each and show the calculation.
3. Which three were slowest, and what do their comments say about the reason?
Say "not available" if a value is missing. Do not guess.
```

**Verify:** compare two stories with the numbers from Lab 3.11. If they differ, find out why. Usual reasons: time zone, a different start state, or an item missing because of paging.

Then ask for something repeatable:

```text
Write an OData query for Azure DevOps Analytics that returns the average cycle time of user stories for each week in the last 12 weeks.
```

Run it in the browser. **Conclusion:** use the assistant to *write* and *explain* queries, and the query to *produce* the numbers.

## Clean up

Keep the work items. If you want to remove the inherited process, first change the project back to *Agile*, then disable and delete `Agile Labs`.
