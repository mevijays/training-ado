# Module 7 theory: Deployments and infrastructure as code

**Exam area:** Design and implement build and release pipelines (35–40%)
**Practice this:** [Module 7 labs](../labs/07-deployments-and-iac.md)

## 1. Continuous delivery

CD keeps software releasable at any moment. Principles:

- **Build once, promote the same artifact** through every environment.
- **Deploy the same way everywhere.** Only configuration changes.
- **Automate everything** except the decision that must be human.
- **Separate deployment from release.** Deploying puts code on servers; releasing shows it to users. Feature flags make this possible.
- **Make rollback boring.** Test it before you need it.

```mermaid
flowchart LR
  B[Build artifact] --> D[Development: automatic] --> S[Staging: automatic + tests] --> A{Approval and checks} --> P[Production: progressive]
```

### Classic release pipelines and YAML

| | Classic release | YAML multi-stage |
| --- | --- | --- |
| Definition | GUI, stored in the service | File in Git, reviewed by PR |
| Approvals | Pre- and post-deployment conditions, gates | Checks on environments |
| Reuse | Task groups | Templates |
| Recommendation | Maintain existing ones | **Use for all new work** |

You still need to recognise classic terms for the exam: artifact trigger, stage, pre-deployment approval, gate, deployment group.

### Environments

An environment is a named target (`dev`, `staging`, `production`) with checks, deployment history and permissions. It can contain **Kubernetes** namespaces or **virtual machines** as resources. A `deployment` job writes the history, so you can see which commit runs where.

## 2. Deployment strategies

| Strategy | How it works | Extra cost | Rollback | Best for |
| --- | --- | --- | --- | --- |
| Recreate | Stop old, start new | None | Redeploy | Non-critical systems |
| **Rolling** | Replace instances in batches | Low | Roll back in batches | Stateless services |
| **Blue-green** | Two full environments, switch traffic | High (double) | Instant switch back | Fast, safe cutover |
| **Canary** | Small % of traffic first, then grow | Low | Send traffic back | High traffic, good telemetry |
| **Ring** | Groups of users: internal → early → all | Low | Stop at the ring | Many tenants, desktop apps |
| **Progressive exposure** | The general idea of growing the audience while watching metrics | – | – | Umbrella term |
| **Feature flags** | Code is deployed but off; turn on per audience | Very low | Turn the flag off | Separating deploy from release |
| **A/B testing** | Two variants compared by a business metric | Low | End the experiment | Learning, not safety |

**Canary vs A/B:** canary asks "is the new version *healthy*?"; A/B asks "which version is *better for the business*?".

### Strategies in deployment jobs

`runOnce`, `rolling` (VM resources, `maxParallel`) and `canary` (`increments: [10, 50]`). Lifecycle hooks: `preDeploy`, `deploy`, `routeTraffic`, `postRouteTraffic`, `on: failure`, `on: success`.

## 3. Feature flags in Azure

**Azure App Configuration** stores settings and feature flags centrally.

- **Filters** decide who sees a feature: percentage or groups (targeting filter), time window, or your own.
- **Variants** return different values, and with telemetry support experiments.
- Applications refresh the values without a restart.
- Use managed identity with the role *App Configuration Data Reader*.
- For secrets, store a **Key Vault reference**, not the secret.

Every flag adds a branch to test. Give each flag an owner and a removal date. Types: *release* (short), *experiment* (short), *ops / kill switch* (long), *permission* (long).

## 4. Minimizing downtime

### Load balancing

| Service | Layer | Scope | Use |
| --- | --- | --- | --- |
| Azure Load Balancer | 4 | Regional (global option) | TCP/UDP |
| Application Gateway | 7 | Regional | HTTP with WAF, path routing |
| Azure Front Door | 7 | Global | HTTP with CDN, WAF, weighted routing |
| Traffic Manager | DNS | Global | Any protocol; slow to switch because of DNS cache |

Remove an instance from rotation, let connections **drain**, update, check health, and return it.

### Deployment slots in App Service

A slot is a live app with its own host name (Standard tier and higher).

1. Deploy to the `staging` slot.
2. It warms up and you test it.
3. **Swap**: traffic moves with no cold start.
4. Problem? Swap again to go back.

- **Slot settings** ("sticky") stay with the slot, for example a connection string to the staging database. Other settings move with the app.
- **Swap with preview** applies the target's settings first, so you can test before completing.
- **Auto swap** swaps after each deployment (not for Linux apps).
- *Testing in production* routes a percentage of traffic to a slot: a simple canary.

### Rolling deployment in Kubernetes

`maxUnavailable: 0` with `maxSurge: 1` keeps full capacity. It works only with a correct **readiness probe**, a graceful shutdown, and a PodDisruptionBudget. `kubectl rollout undo` goes back.

## 5. Reliable ordering of dependency deployments

Deploy what others need first: **infrastructure → database → back end → front end**.

| Tool | Purpose |
| --- | --- |
| `dependsOn` between stages | Order in one pipeline |
| Pipeline resources with a trigger | Start after another team's pipeline |
| Implicit dependencies in Bicep / Terraform | Order of resources |
| Health check before the next stage | Confirm it is *working*, not only deployed |

Ordering does not remove the time when old and new versions run together. So changes must be **backward compatible**.

### Expand and contract for databases

| Step | Change | Safe because |
| --- | --- | --- |
| 1. Expand | Add the new nullable column | Old code ignores it |
| 2. Migrate | Deploy code that writes both and reads the new one; backfill data | Both exist |
| 3. Contract | Remove the old column in a later release | Nothing uses it now |

Never rename or drop a column in the same release as the code change.

## 6. Hotfix path

A hotfix path is a fast but controlled route for urgent fixes. Design it **before** the incident.

1. Branch from the production tag: `hotfix/1.4.1`.
2. Make the smallest possible fix, with a test.
3. Fast review, with required checks still on.
4. Run a shorter pipeline: build, unit and smoke tests, security scan.
5. Deploy progressively; watch.
6. **Merge the fix back to `main`**, or it returns in the next release.

Shorten the queue, not the safety. In Azure Pipelines, **out-of-order stage execution** can skip ahead of slower stages, except stages marked `isSkippable: false`. Roll back first if that is faster than fixing.

## 7. Deployment resiliency

| Technique | Protects against |
| --- | --- |
| Health probes and automatic rollback (`helm upgrade --rollback-on-failure`, called `--atomic` before Helm 4) | Bad version |
| Idempotent scripts | Partial failure and rerun |
| Retry with back-off | Temporary errors |
| Timeouts | Hanging steps |
| Exclusive lock | Two deployments at once |
| Multi-region, one region at a time | Regional failure, wide impact |
| Bake time between rings | Slow-appearing problems |
| Database restore point | Data damage |

**Roll back or roll forward?** Roll back when the database is compatible and the previous version was good. Roll forward when data has already changed in a way the old version cannot read.

## 8. Deploying containers, binaries, scripts and databases

| Target | Task |
| --- | --- |
| App Service (package) | `AzureWebApp@1` |
| App Service (container) | `AzureWebAppContainer@1` |
| AKS (manifests) | `KubernetesManifest@1` |
| AKS (Helm) | `HelmDeploy@1` |
| Container Apps | `AzureContainerApps@1` |
| Script | `AzureCLI@3`, `AzurePowerShell@5` |
| Azure SQL | `SqlAzureDacpacDeployment@1` |
| VMs | Environment with VM resources |

Database approaches: **state-based** (DACPAC: describe the target, the tool calculates the difference) and **migration-based** (EF Core, Flyway, Liquibase: ordered scripts). For migrations, generate an **idempotent script** in the build and review it. For DACPAC, keep `BlockOnPossibleDataLoss` on.

### AKS and its connection to the pipeline

| Question | Recommended answer |
| --- | --- |
| Pipeline → Azure | Azure Resource Manager service connection with **workload identity federation** |
| Pipeline → cluster | The same connection; `connectionType: azureResourceManager` |
| Who may do what in the cluster | **Entra ID with Azure RBAC for Kubernetes**, local accounts disabled |
| Role for the pipeline | *Azure Kubernetes Service Cluster User* + *RBAC Writer* on the namespace |
| Command line with Entra | `kubelogin` (`KubeloginInstaller@0`) |
| AKS → ACR | `AcrPull` for the kubelet identity |
| Pod → Azure services | **Microsoft Entra Workload ID** |
| Private cluster | Agent inside the VNet, or `az aks command invoke` |

### Java to AKS, end to end

```mermaid
flowchart LR
  C[Commit] --> M[mvn verify] --> I[docker build] --> SC[Scan] --> ACR[(ACR)] --> H[Helm upgrade] --> AKS[AKS] --> SM[Smoke test]
```

## 9. Infrastructure as code

IaC describes infrastructure in files: versioned, reviewed, repeatable, testable.

| | Declarative | Imperative |
| --- | --- | --- |
| You write | The result you want | The steps |
| Examples | Bicep, Terraform, Kubernetes YAML | Azure CLI, PowerShell |
| Repeat run | Safe by design (idempotent) | You must write it to be safe |

### Bicep or Terraform?

| | Bicep | Terraform |
| --- | --- | --- |
| Scope | Azure (plus some extensions) | Many clouds and SaaS |
| State | None to manage; Azure is the state | **State file** you must store, lock and protect |
| New Azure features | Immediately | `azurerm` later; `azapi` immediately |
| Preview | `what-if` | `plan` |
| Removing resources | **Deployment stacks** | `destroy`, or delete from code |
| Reuse | Modules, Azure Verified Modules | Modules, Azure Verified Modules |

Choose Bicep for Azure only and simple operation; Terraform for multi-cloud or existing skills. Do not manage the same resource with both.

### IaC pipeline

`lint → validate → security scan → what-if/plan → approval → apply → verify`

- Apply **the reviewed plan file**, not a new plan.
- Terraform state: Azure Storage with Entra ID authentication, locking, versioning and restricted access. State can contain secrets.
- Bicep default mode is *incremental*: resources not in the template are left alone. *Complete* mode deletes them. Deployment stacks are the modern, safer way to manage deletion.
- Protect critical resources with locks or stack deny settings.

### Configuration management

IaC creates resources. Configuration management controls what is **inside** them over time.

| Need | Tool |
| --- | --- |
| Settings of applications | Azure App Configuration, Key Vault |
| Settings inside VMs, with drift detection | Azure Machine Configuration (DSC based) |
| Many servers and network devices | Ansible |
| Governance rules | Azure Policy |
| Kubernetes from Git | GitOps with Flux or Argo CD |

**Drift** is a difference between code and reality. Detect it with a scheduled `plan` or `what-if`; reduce it by removing manual write access.

**Mutable or immutable?** Mutable servers are patched in place and drift. Immutable servers are replaced with a new image. Prefer immutable.

Strategy checklist: one tool per layer, modules with versions, separate state per environment, parameters per environment, secrets only by reference, changes only through the pipeline.

## 10. Exam cues

- "Zero downtime and instant rollback on App Service" → **deployment slots**.
- "Database connection must not move during swap" → mark as **slot setting**.
- "Limit the feature to 10% of users with no new deployment" → **feature flag** with targeting.
- "Compare two versions by conversion rate" → **A/B testing**.
- "Internal users first, then early adopters" → **rings**.
- "Prevent two pipelines from deploying together" → **exclusive lock**.
- "Preview Bicep changes" → **what-if**.
- "Delete resources removed from the template" → **deployment stacks**.

## 11. Check yourself

1. Why separate deployment from release?
2. Why must database changes be backward compatible in a rolling deployment?
3. Where should Terraform state be stored and why?
4. What must always happen after a hotfix?

<details><summary>Answers</summary>

1. You can ship code safely without exposing it, then release to a chosen audience and switch it off instantly.
2. Old and new versions run at the same time against the same database.
3. In remote storage with locking, versioning and access control, because it is shared, must not be corrupted by parallel runs, and may contain secrets.
4. The fix is merged back to `main`.
</details>

## Sources

- [Deployment jobs](https://learn.microsoft.com/en-us/azure/devops/pipelines/process/deployment-jobs)
- [App Service staging environments](https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots)
- [Feature management in App Configuration](https://learn.microsoft.com/en-us/azure/azure-app-configuration/concept-feature-management)
- [Bicep deployment stacks](https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/deployment-stacks)
- [Azure RBAC for Kubernetes authorization](https://learn.microsoft.com/en-us/azure/aks/manage-azure-rbac)
