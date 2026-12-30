# Lab 0: Prepare your lab environment

Do this once. Every other lab starts from here.

**Time:** 45 minutes · **Cost:** free

## 0.1 Accounts

| You need | Used in | Notes |
| --- | --- | --- |
| Microsoft account or work account | All | |
| Azure DevOps organization | All | Created in [Lab 1.1](01-introduction-to-devops.md#lab-11-create-an-organization-and-project). An existing one such as `mevijays` is fine |
| GitHub account | 1, 2, 4, 6, 9–12 | Free plan is enough for most labs. Use a **public** repository where a lab says so |
| Azure subscription | 5 (ACR), 7, 10, 11, 12 | Labs marked 💰 create paid resources |
| GitHub Copilot | Labs marked 🤖 | Copilot Free covers chat. The cloud agent and code review need a paid plan |

### Which kind of organization do you have?

Open **Organization settings → Microsoft Entra**.

- *Connected to a tenant*: all labs work.
- *Not connected* (created with a personal Microsoft account): labs marked 🏢 need a connected organization. Each has a fallback or can be read as a demonstration.

## 0.2 Tools

| Tool | Check | Needed for |
| --- | --- | --- |
| Git 2.40+ | `git --version` | All |
| Azure CLI | `az version` | All |
| Node.js 22+ | `node --version` | 1, 4–9 |
| Java 17+ and Maven 3.9+ | `mvn -version` | 5, 7, 12 |
| Docker | `docker version` | 5, 6, 7 |
| GitHub CLI | `gh --version` | 1, 2, 9–12 |
| `jq` | `jq --version` | Scripts |
| kubectl and Helm | `helm version` | 7, 12 |
| Terraform 1.9+ | `terraform version` | 7 |
| VS Code with GitHub Copilot | | Labs marked 🤖 |

Add the Azure DevOps extension:

```bash
az extension add --name azure-devops --upgrade
```

## 0.3 Set your variables

The labs use these names. Set them in each new terminal, or save them in a file and `source` it.

```bash
export ADO_ORG=mevijays            # your organization name
export ADO_PROJECT=az401-labs      # the lab project
export GH_OWNER=your-github-user   # your GitHub user or organization
export LOCATION=centralindia       # your Azure region
```

## 0.4 Sign in

```bash
az login
```

```bash
gh auth login
```

Point the CLI to your lab project:

```bash
az devops configure --defaults organization=https://dev.azure.com/$ADO_ORG project=$ADO_PROJECT
```

Check that it works:

```bash
az devops project list --query "value[].name" --output table
```

> **`TF400813` or an empty list?** Your personal account may exist in several tenants. Run `az login --tenant <tenant-id>`. As a last resort run `az devops login` and paste a personal access token with a short expiry (see [Lab 10.3](10-security-and-compliance.md#lab-103-personal-access-tokens-and-the-github-app)).

## 0.5 Turn on hosted agents

New organizations often have **no** free Microsoft-hosted job until it is requested.

1. Go to **Organization settings → Parallel jobs**.
2. Look at *Private projects → Microsoft-hosted*. You need at least **1**.
3. If it is 0, submit the [free parallelism request](https://aka.ms/azpipelines-parallelism-request). It can take a few working days.
4. While you wait, use a [self-hosted agent](06-ci-pipelines-and-testing.md#lab-69-run-your-own-agent). In the YAML replace the two `pool` lines with `pool: <your pool name>`.

**Symptom when it is missing:** *"No hosted parallelism has been purchased or granted."*

## 0.6 Create the lab repository

The folder [`code/`](code/) contains small, tested applications. You will push them to one repository that all later labs use.

| Folder | Content |
| --- | --- |
| `node-api/` | Express API with unit and integration tests, and a Dockerfile |
| `java-api/` | Spring Boot API with tests, a coverage rule, a Dockerfile and a Helm chart |
| `react-web/` | React front end with run-time configuration |
| `infra/` | Bicep and Terraform |
| `database/` | SQL database project |
| `k8s/` | Manifest for the rolling update lab |
| `packages/` | Small npm, NuGet, Python and Maven packages |
| `strategies/` | Blue-green and canary simulation |
| `feature-flags/` | Feature flag simulation |
| `load/` | Locust load test |
| `kql/` | KQL incident simulation |
| `tracing/` | Two services with OpenTelemetry |
| `extension/` | A pipeline task for the Marketplace |
| `scripts/` | Helper scripts used in the labs |

First create the project ([Lab 1.1](01-introduction-to-devops.md#lab-11-create-an-organization-and-project)), then:

```bash
az repos create --name az401-app
```

```bash
cp -R docs/labs/code ~/az401-app && cd ~/az401-app && git init -b main && git add . && git commit -m "Add lab applications"
```

```bash
git remote add origin https://dev.azure.com/$ADO_ORG/$ADO_PROJECT/_git/az401-app && git push -u origin main
```

**Expected result:** *Repos → Files* shows the folders. `node_modules` and `target` are absent, because `.gitignore` excludes them.

## 0.7 How to use pipeline files

Code blocks that start with `# file: <path>` are complete files. Save them in `az401-app` under that path, commit and push. Then create the pipeline once:

```bash
az pipelines create --name lab-first --repository az401-app --repository-type tfsgit --branch main --yml-path pipelines/first.yml --skip-first-run
```

**Check a file before you push it.** This compiles YAML with Azure Pipelines but runs nothing:

```bash
./scripts/preview-pipeline.sh <pipeline-id> pipelines/first.yml
```

It finds wrong keywords, wrong structure and missing tasks. It does **not** prove that a service connection, feed or variable group exists.

**Create environments first.** If a pipeline names an environment that does not exist, a run can fail with *"Environment … could not be found"*, mainly for pipelines that were created with the CLI. Create it in **Pipelines → Environments → New environment** (resource: *None*), or with:

```bash
./scripts/create-environments.sh trace-test trace-production
```

## 0.8 Azure service connection 💰

Needed for labs that deploy to Azure. The recommended type has **no secret**.

1. Create a resource group. Limiting the connection to one group limits the damage of a mistake.

   ```bash
   az group create --name rg-az401 --location $LOCATION
   ```

2. In Azure DevOps: **Project settings → Service connections → New service connection → Azure Resource Manager**.
3. Identity type **App registration (automatic)**, credential **Workload identity federation**.
4. Scope: your subscription, resource group **`rg-az401`**.
5. Name: **`sc-azure-labs`**. Leave *Grant access permission to all pipelines* **off**.
6. Save.

The first pipeline that uses it shows *"This pipeline needs permission to access a resource"*. Select **View → Permit**.

If you cannot create app registrations in your tenant, use the managed identity method in [Lab 10.1](10-security-and-compliance.md#lab-101-service-principal-managed-identity-and-federation).

## 0.9 Clean up

**Paid resources cost money until they are deleted.** After a 💰 lab:

```bash
az group delete --name rg-az401 --yes --no-wait
```

This command deletes everything in the group and cannot be undone. Deleting the group also removes the access of `sc-azure-labs`; to continue later, create the group again and give the connection's identity the *Contributor* role on it.

At the end of the course, delete the project in **Project settings → Overview → Delete**.
