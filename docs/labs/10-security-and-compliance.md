# Module 10 labs: security and compliance

**Theory:** [Module 10](../theory/10-security-and-compliance.md) · **Before you start:** [Lab 0](00-setup.md)

| Lab | Topic |
| --- | --- |
| 10.1 | Service principal, managed identity and federation |
| 10.2 | Secretless deployment from GitHub Actions |
| 10.3 | Personal access tokens and the GitHub App |
| 10.4 | Users, permissions and access levels |
| 10.5 | Key Vault with Azure Pipelines and GitHub Actions 💰 |
| 10.6 | Certificates, secure files and GitHub secrets |
| 10.7 | Prevent leaks |
| 10.8 | GitHub Advanced Security for Azure DevOps 💰 |
| 10.9 | GitHub security features |
| 10.10 | Microsoft Defender for Cloud DevOps Security 🏢 |
| 10.11 | Scanning strategy, SBOM and evidence |

All passwords and keys in these labs are **invented**. Never use a real one to test a scanner.

## Lab 10.1 Service principal, managed identity and federation

**Goal:** build by hand what the button *Workload identity federation (automatic)* does, so that you understand each part.

1. Create a user-assigned managed identity:

   ```bash
   az identity create --name id-az401-pipeline --resource-group rg-az401 --location $LOCATION
   ```

2. Give it only what it needs. *Reader* on one resource group is enough to look:

   ```bash
   az role assignment create --assignee-object-id $(az identity show --name id-az401-pipeline --resource-group rg-az401 --query principalId -o tsv) --assignee-principal-type ServicePrincipal --role Reader --scope $(az group show --name rg-az401 --query id -o tsv)
   ```

3. Create the service connection as a file. It contains **no secret**:

   ```bash
   jq -n --arg client "$(az identity show --name id-az401-pipeline --resource-group rg-az401 --query clientId -o tsv)" --arg tenant "$(az account show --query tenantId -o tsv)" --arg sub "$(az account show --query id -o tsv)" --arg subname "$(az account show --query name -o tsv)" --arg project "$(az devops project show --project $ADO_PROJECT --query id -o tsv)" --arg pname "$ADO_PROJECT" '{name:"sc-az401-manual", type:"azurerm", url:"https://management.azure.com/", authorization:{scheme:"WorkloadIdentityFederation", parameters:{tenantid:$tenant, serviceprincipalid:$client}}, data:{subscriptionId:$sub, subscriptionName:$subname, environment:"AzureCloud", scopeLevel:"Subscription", creationMode:"Manual"}, isShared:false, serviceEndpointProjectReferences:[{name:"sc-az401-manual", projectReference:{id:$project, name:$pname}}]}' > sc.json && az devops service-endpoint create --service-endpoint-configuration sc.json --query authorization.parameters
   ```

4. The output has `workloadIdentityFederationIssuer` and `workloadIdentityFederationSubject`. Tell the identity to trust **exactly** this pair:

   ```bash
   az identity federated-credential create --name ado --identity-name id-az401-pipeline --resource-group rg-az401 --issuer "<issuer from the output>" --subject "<subject from the output>" --audiences api://AzureADTokenExchange
   ```

5. Open the connection in the portal → **Verify**. Then:

   ```yaml
   # file: pipelines/identity.yml
   trigger: none

   pool:
     vmImage: ubuntu-latest

   steps:
     - checkout: none
     - task: AzureCLI@3
       displayName: Who am I?
       inputs:
         connectionType: azureRM
         azureSubscription: sc-az401-manual
         scriptType: bash
         scriptLocation: inlineScript
         inlineScript: |
           az account show --query "{user:user.name, type:user.type}"
           az resource list --resource-group rg-az401 --query "length(@)"
           if az tag update --resource-id "$(az group show --name rg-az401 --query id -o tsv)" --operation merge --tags lab=1; then
             echo "##vso[task.logissue type=error]Writing must not work with Reader"; exit 1
           fi
           echo "Writing was refused, as expected"
   ```

6. **Break the trust:** change one letter of the subject in the federated credential, wait a minute, and run again. Read the error `AADSTS700213`. It shows the subject that was presented. Correct it.
7. **Choose the identity:**

   | Workload | Identity |
   | --- | --- |
   | App in App Service reads Key Vault | |
   | Azure Pipelines deploys to Azure | |
   | Three web apps need the same access | |
   | Script on a server in your own data centre | |

   <details><summary>Answers</summary>System-assigned managed identity; app registration or user-assigned identity with federation; one user-assigned identity; service principal with a certificate (or Azure Arc, which gives a managed identity).</details>

**Old connections:** open **Project settings → Service connections**. A connection with a secret has *Convert*; one with the retired issuer `vstoken.dev.azure.com` has *Update*. The old issuer stops on **July 1, 2027**.

## Lab 10.2 Secretless deployment from GitHub Actions

1. Create an identity and a role assignment for GitHub (change the role to *Website Contributor* or *Contributor* only if the workflow deploys):

   ```bash
   az identity create --name id-az401-github --resource-group rg-az401 --location $LOCATION && az role assignment create --assignee-object-id $(az identity show --name id-az401-github --resource-group rg-az401 --query principalId -o tsv) --assignee-principal-type ServicePrincipal --role Reader --scope $(az group show --name rg-az401 --query id -o tsv)
   ```

2. **Find the subject format of your repository.** Repositories created after July 15, 2026 contain numeric IDs:

   ```bash
   gh api repos/$GH_OWNER/az401-gh --jq '"created \(.created_at)\nold: repo:\(.full_name):environment:production\nnew: repo:\(.owner.login)@\(.owner.id)/\(.name)@\(.id):environment:production"'
   ```

3. Trust only the **environment** `production`, so that a token exists only after its approval:

   ```bash
   az identity federated-credential create --name github-production --identity-name id-az401-github --resource-group rg-az401 --issuer https://token.actions.githubusercontent.com --subject "<the right line from step 2>" --audiences api://AzureADTokenExchange
   ```

4. Save three values. They are identifiers and not secrets:

   ```bash
   gh variable set AZURE_CLIENT_ID --body $(az identity show --name id-az401-github --resource-group rg-az401 --query clientId -o tsv) && gh variable set AZURE_TENANT_ID --body $(az account show --query tenantId -o tsv) && gh variable set AZURE_SUBSCRIPTION_ID --body $(az account show --query id -o tsv)
   ```

5. ```yaml
   # file: .github/workflows/azure-login.yml
   name: azure-login

   on: [workflow_dispatch]

   permissions:
     contents: read

   jobs:
     with-environment:
       runs-on: ubuntu-latest
       environment: production
       permissions:
         id-token: write
       steps:
         - uses: azure/login@v3
           with:
             client-id: ${{ vars.AZURE_CLIENT_ID }}
             tenant-id: ${{ vars.AZURE_TENANT_ID }}
             subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
         - run: az resource list --resource-group rg-az401 --output table

     without-environment:
       runs-on: ubuntu-latest
       permissions:
         id-token: write
       steps:
         - uses: azure/login@v3
           with:
             client-id: ${{ vars.AZURE_CLIENT_ID }}
             tenant-id: ${{ vars.AZURE_TENANT_ID }}
             subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
   ```

6. **Expected result:** the first job works after the approval. The second fails with `AADSTS700213`, because its subject ends with `ref:refs/heads/main`. The rule protects you.
7. **Deploy the web app** of [Lab 7.1](07-deployments-and-iac.md#lab-71-release-to-app-service-with-a-slot-swap-): give the identity *Website Contributor* on the app, and add `azure/webapps-deploy@v3` with `app-name`, `slot-name: staging` and `package` after the login.

## Lab 10.3 Personal access tokens and the GitHub App

**A. `GITHUB_TOKEN`.** It exists for each job and ends with it. See its rights in the log under *Set up job → GITHUB_TOKEN Permissions*. Then:

```yaml
# file: .github/workflows/token.yml
name: token

on: [workflow_dispatch]

permissions: {}

jobs:
  no-rights:
    runs-on: ubuntu-latest
    continue-on-error: true
    steps:
      - env:
          GH_TOKEN: ${{ github.token }}
        run: gh issue create --repo "$GITHUB_REPOSITORY" --title "Test" --body "Should fail"

  minimal-rights:
    runs-on: ubuntu-latest
    permissions:
      issues: write
    steps:
      - env:
          GH_TOKEN: ${{ github.token }}
        run: gh issue create --repo "$GITHUB_REPOSITORY" --title "Test" --body "Created with GITHUB_TOKEN"
```

An issue or push made with `GITHUB_TOKEN` does **not** start other workflows. This prevents endless loops.

**B. GitHub App,** for automation over several repositories:

1. GitHub → Settings → Developer settings → **GitHub Apps → New GitHub App**. Turn off *Webhook*. Repository permission: *Issues: Read and write*. Install it on `az401-gh` only.
2. Note the **Client ID**, generate a private key, and store both:

   ```bash
   gh variable set APP_CLIENT_ID --body "<client id>" && gh secret set APP_PRIVATE_KEY < <downloaded-key.pem>
   ```

   Then delete the file.
3. ```yaml
   # file: .github/workflows/app-token.yml
   name: app-token

   on: [workflow_dispatch]

   permissions: {}

   jobs:
     issue:
       runs-on: ubuntu-latest
       steps:
         - id: app
           uses: actions/create-github-app-token@v3
           with:
             client-id: ${{ vars.APP_CLIENT_ID }}
             private-key: ${{ secrets.APP_PRIVATE_KEY }}
             permission-issues: write
         - env:
             GH_TOKEN: ${{ steps.app.outputs.token }}
           run: gh issue create --repo "$GITHUB_REPOSITORY" --title "From the app" --body "This starts other workflows"
   ```

4. The author of the issue is the **app**, not a person. It keeps working when a colleague leaves.

**C. Personal access token in Azure DevOps**

1. User settings → **Personal access tokens → New token**: **one organization**, only *Work Items (Read)*, expiry 7 days. *All accessible organizations* is a **global** token; these stop working on **January 27, 2027**.
2. Use it without showing it. In Zsh:

   ```bash
   read -rs "?Token: " PAT; curl -s -o /dev/null -w 'projects: %{http_code}\n' -u ":$PAT" "https://dev.azure.com/$ADO_ORG/_apis/projects?api-version=7.1"; curl -s -o /dev/null -w 'feeds:    %{http_code}\n' -u ":$PAT" "https://feeds.dev.azure.com/$ADO_ORG/_apis/packaging/feeds?api-version=7.1"
   ```

   Explain the results with the scope of the token. Then **revoke** the token and run the command again.
3. **Organization settings → Policies** 🏢: limit creation of tokens, global tokens and their lifetime.

**D. Better than a token: an Azure DevOps service connection** 🏢

1. Organization settings → Users → add the identity `id-az401-pipeline` with *Basic* access, and add it to *Readers* of the project.
2. Project settings → Service connections → New → **Azure DevOps** → select the identity → name `sc-ado`.
3. ```yaml
   # file: pipelines/ado-connection.yml
   trigger: none

   pool:
     vmImage: ubuntu-latest

   steps:
     - checkout: none
     - task: AzureCLI@3
       inputs:
         connectionType: azureDevOps
         azureDevOpsServiceConnection: sc-ado
         scriptType: bash
         scriptLocation: inlineScript
         inlineScript: az devops project list --organization "$(System.CollectionUri)" --query "value[].name" -o tsv
   ```

**E. Order of preference.** Complete: job token (`System.AccessToken`, `GITHUB_TOKEN`) → … → … → personal access token.

<details><summary>Answer</summary>Job token → federated identity (OIDC, service connection) → GitHub App → fine-grained personal token → classic token. Move to the right only if the option before is impossible.</details>

## Lab 10.4 Users, permissions and access levels

1. **Access level** (what the licence allows) and **permission** (what you may do) are different. List the levels:

   ```bash
   az devops user list --query "items[].{user:user.principalName, level:accessLevel.licenseDisplayName}" -o table
   ```

2. **Groups, not persons.** Project settings → Permissions → New group `Release Managers`. Then Repos → `az401-app` → Security: the group gets *Contribute: Not set*. On environment `web-production` → Security: role *User*.
3. **Allow, Deny, Not set.** Put a test user in two groups, one with *Allow* and one with *Deny* for *Delete work items*. Which one wins? *Deny* — with few exceptions, for example for organization administrators.
4. Select a permission → **Why?** to see where it is inherited from.
5. **What may a pipeline do?** Project settings → Pipelines → Settings:

   | Setting | Safe value |
   | --- | --- |
   | Limit job authorization scope to current project | On |
   | Protect access to repositories in YAML pipelines | On |
   | Limit variables that can be set at queue time | On |
   | Shell tasks arguments validation | On |

6. Run a pipeline that checks out a repository of **another** project. It is refused. That is how it should be.
7. **Stakeholder:** give a test user this level. They can work with the backlog but cannot see the code of a private project.
8. **GitHub:** `gh api repos/$GH_OWNER/az401-gh/collaborators --jq '.[]|{login, role_name}'`. In an organization, give access to **teams**, and set the base permission to *Read* or *None*.
9. **Just in time** 🏢: with Microsoft Entra Privileged Identity Management a person activates an administrator group for a few hours, with a reason. Write down which three groups in your organization should work like that.

## Lab 10.5 Key Vault with Azure Pipelines and GitHub Actions 💰

The cost is a few cents.

1. ```bash
   KV=kv-az401-$RANDOM && az keyvault create --name $KV --resource-group rg-az401 --location $LOCATION --enable-rbac-authorization true
   ```

2. Allow yourself to write secrets, and create one. Wait a minute for the role:

   ```bash
   az role assignment create --assignee $(az ad signed-in-user show --query id -o tsv) --role "Key Vault Secrets Officer" --scope $(az keyvault show --name $KV --query id -o tsv)
   ```

   ```bash
   az keyvault secret set --vault-name $KV --name ApiKey --value "demo-$RANDOM" --query id
   ```

3. Give the identities of `sc-azure-labs` and `id-az401-github` the role **Key Vault Secrets User**. *Contributor* cannot read secrets.
4. ```yaml
   # file: pipelines/keyvault.yml
   trigger: none

   parameters:
     - name: vault
       type: string

   pool:
     vmImage: ubuntu-latest

   steps:
     - checkout: none
     - task: AzureKeyVault@2
       inputs:
         azureSubscription: sc-azure-labs
         KeyVaultName: ${{ parameters.vault }}
         SecretsFilter: ApiKey        # never '*': get only what you need
         RunAsPreJob: false
     - script: |
         echo "Masked: $(ApiKey)"
         echo "Length: ${#API_KEY}"
       env:
         API_KEY: $(ApiKey)
   ```

5. **Variable group:** Library → `kv-settings` → *Link secrets from an Azure key vault*. Compare: with the group, the secret is available for the whole job; with the task, only after that step.
6. **GitHub:**

   ```yaml
   # file: .github/workflows/keyvault.yml
   name: keyvault

   on:
     workflow_dispatch:
       inputs:
         vault:
           required: true
           type: string

   permissions:
     contents: read

   jobs:
     read:
       runs-on: ubuntu-latest
       environment: production
       permissions:
         id-token: write
       steps:
         - uses: azure/login@v3
           with:
             client-id: ${{ vars.AZURE_CLIENT_ID }}
             tenant-id: ${{ vars.AZURE_TENANT_ID }}
             subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
         - name: Read one secret
           env:
             VAULT: ${{ inputs.vault }}
           run: |
             value=$(az keyvault secret show --vault-name "$VAULT" --name ApiKey --query value -o tsv)
             echo "::add-mask::$value"
             echo "Length: ${#value}"
   ```

   `::add-mask::` must come **before** any output of the value.
7. **Best: the pipeline never sees the secret.** The app reads it with its own identity:

   ```bash
   az webapp config appsettings set --name <app> --resource-group rg-az401 --settings "API_KEY=@Microsoft.KeyVault(SecretUri=https://$KV.vault.azure.net/secrets/ApiKey)"
   ```

   Give the web app's identity *Key Vault Secrets User*. The portal shows a green mark next to the setting.
8. **Rotate:** set a new value and run the pipeline again. No YAML changes. Who else must know about the new value?

## Lab 10.6 Certificates, secure files and GitHub secrets

1. Create a test certificate. It is only for this lab:

   ```bash
   openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 30 -subj "/CN=lab.example.com" && openssl pkcs12 -export -out lab.pfx -inkey key.pem -in cert.pem -passout pass:lab-only
   ```

2. **Pipelines → Library → Secure files → +** and upload `lab.pfx`. You cannot download it again in the portal.
3. ```yaml
   # file: pipelines/secure-file.yml
   trigger: none

   pool:
     vmImage: ubuntu-latest

   steps:
     - checkout: none
     - task: DownloadSecureFile@1
       name: certificate
       inputs:
         secureFile: lab.pfx
     - script: openssl pkcs12 -in "$(certificate.secureFilePath)" -nokeys -passin pass:lab-only | openssl x509 -noout -subject -enddate
       displayName: Read the certificate
   ```

   Permit it on the first run. The file is deleted from the agent after the job. In a real project the password is a secret variable.
4. **GitHub** has no secure files. Encode the file and store it as a secret (up to 48 KB):

   ```bash
   base64 < lab.pfx | gh secret set LAB_PFX
   ```

   In the workflow: `echo "$LAB_PFX" | base64 --decode > "$RUNNER_TEMP/lab.pfx"`.
5. **Key Vault renews certificates** 💰: `az keyvault certificate create --vault-name $KV --name lab --policy "$(az keyvault certificate get-default-policy)"`. Look at the renewal action in the policy.
6. **Secret, key or certificate?** A database password; the RSA key that signs a package; the TLS certificate of a web site.

Delete the local files: `rm key.pem cert.pem lab.pfx sc.json`.

## Lab 10.7 Prevent leaks

**A. Five ways a secret leaves a pipeline.** For each one, write the protection:

| Leak | Protection |
| --- | --- |
| `echo $(secret)` in a changed form, for example Base64 | |
| Secret as a command-line argument (visible in the process list and in debug logs) | |
| Secret in an artifact, for example a `.env` file | |
| Pull request from a fork | |
| Script injection through a branch name or an issue title | |

<details><summary>Answers</summary>Do not print, limit who can edit pipelines; pass it through <code>env</code>; check the content before you publish; no secrets for fork builds; put untrusted text into <code>env</code>, never directly into the script.</details>

**B. Find a secret in the history.** Use an empty folder and an invented key:

```bash
mkdir -p ~/leak-lab && cd ~/leak-lab && git init -q && printf 'aws_access_key_id = AKIA%s\naws_secret_access_key = %s\n' "$(LC_ALL=C tr -dc 'A-Z2-7' < /dev/urandom | head -c 16)" "$(LC_ALL=C tr -dc 'A-Za-z0-9' < /dev/urandom | head -c 40)" > config.ini && git add . && git commit -qm "Add config" && git rm -q config.ini && git commit -qm "Remove secret"
```

```bash
docker run --rm -v "$PWD":/repo zricethezav/gitleaks:latest git /repo --redact --verbose
```

**Expected result:** the leaks are found **although the file is deleted**. Deleting a file does not remove it from the history. [Lab 2.12](02-version-control-with-git.md) shows how to clean it, but the first step is always: **revoke the secret**.

**C. Stop it earlier:** the hook of [Lab 2.4](02-version-control-with-git.md) → push protection (10.8, 10.9) → scan in the pipeline (Lab 6.6).

**D. Audit your workflows** for injection and too many permissions:

```bash
docker run --rm -v "$PWD":/repo ghcr.io/zizmorcore/zizmor:latest --offline /repo/.github/workflows
```

Run it in `az401-gh`. Correct one finding.

## Lab 10.8 GitHub Advanced Security for Azure DevOps 💰

Billed per active committer in each month. Read the estimate on the page before you confirm, and turn it off at the end.

1. Project settings → **Repos → Repositories → az401-app** → turn on **Secret Protection** and **Code Security** → **Begin billing**.
2. **Push protection.** Commit an invented key in a supported format to a new branch and push. **Expected result:** the push is rejected with the file, the line and the commit. Remove the commit (`git reset --hard origin/main`), do not bypass it.
3. **Code scanning, quick way:** in the same settings, *Options* → **CodeQL default setup**. It scans the default branch without YAML.
4. **Code and dependency scanning in a pipeline,** which also covers pull requests:

   ```yaml
   # file: pipelines/advanced-security.yml
   # needs-extension: tasks appear when Advanced Security is available in the organization
   trigger:
     branches:
       include: [main]

   schedules:
     - cron: '0 2 * * 0'
       displayName: Weekly, because new vulnerabilities are found in old code
       branches:
         include: [main]
       always: true

   pool:
     vmImage: ubuntu-latest

   steps:
     - task: AdvancedSecurity-Codeql-Init@1
       inputs:
         languages: javascript,java
         enableAutomaticCodeQLInstall: true
     - script: |
         npm ci --prefix node-api
         mvn -B -q -f java-api/pom.xml compile
       displayName: Build and restore
     - task: AdvancedSecurity-Dependency-Scanning@1
     - task: AdvancedSecurity-Codeql-Analyze@1
   ```

5. **Create a finding.** On a branch, add to the API a route that builds a shell command from a query parameter, run the pipeline on `main` and on the branch, and look at **Repos → Advanced Security**. Read the path from *source* to *sink*. Delete the branch.
6. **Autofix** (public preview): open a code scanning alert and let the agent suggest a change. It opens a pull request. Check the tests, review it, and decide.
7. **Gate:** Repos → Branches → `main` → Branch policies → **Status checks → +** → genre `AdvancedSecurity`, name `NewHighAndCritical`, required. Now a pull request with a **new** high finding cannot be merged. `AllHighAndCritical` also counts old ones.
8. **Triage** an alert: *Close alert → Risk accepted* or *False positive* with a reason. Who may do that in your team?
9. **With MCP:** *"List the open high and critical Advanced Security alerts of az401-app, grouped by type. Which one would you fix first, and why?"*
10. Turn off both products.

## Lab 10.9 GitHub security features

Free for **public** repositories.

1. Settings → **Advanced Security**: turn on Dependabot alerts, Dependabot security updates, secret scanning with push protection, and CodeQL **default setup**.
2. **Push protection:** same test as in Lab 10.8. Compare the message.
3. **Old dependency:** on a branch, set a package in `node-api/package.json` to an old version with a known vulnerability, for example `"lodash": "4.17.15"`, run `npm install`, and open a pull request with this workflow in place:

   ```yaml
   # file: .github/workflows/dependency-review.yml
   name: dependency-review

   on: [pull_request]

   permissions:
     contents: read

   jobs:
     review:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v7
         - uses: actions/dependency-review-action@v5
           with:
             fail-on-severity: high
             deny-licenses: AGPL-3.0-only, AGPL-3.0-or-later
   ```

   **Expected result:** the check fails and names the vulnerability.
4. **CodeQL advanced setup,** when you want your own queries or build. Turn default setup off first:

   ```yaml
   # file: .github/workflows/codeql.yml
   name: codeql

   on:
     push:
       branches: [main]
     pull_request:
     schedule:
       - cron: '0 2 * * 0'

   permissions:
     contents: read

   jobs:
     analyze:
       runs-on: ubuntu-latest
       permissions:
         contents: read
         security-events: write
       steps:
         - uses: actions/checkout@v7
         - uses: github/codeql-action/init@v4
           with:
             languages: javascript-typescript
             queries: security-extended
         - uses: github/codeql-action/analyze@v4
   ```

5. **Third-party results** in the same list. Trivy writes a SARIF file:

   ```yaml
   # file: .github/workflows/image-scan.yml
   name: image-scan

   on:
     push:
       branches: [main]
       paths: [node-api/**]

   permissions:
     contents: read

   jobs:
     scan:
       runs-on: ubuntu-latest
       permissions:
         contents: read
         security-events: write
       steps:
         - uses: actions/checkout@v7
         - run: docker build -t candidate node-api
         - uses: aquasecurity/trivy-action@v0.36.0
           with:
             image-ref: candidate
             format: sarif
             output: trivy.sarif
             severity: HIGH,CRITICAL
         - uses: github/codeql-action/upload-sarif@v4
           with:
             sarif_file: trivy.sarif
   ```

   In a real project replace the tag of third-party actions by a full commit SHA.
6. **Copilot Autofix** 🤖: open a CodeQL alert → *Generate fix*. Review it like the code of a colleague.
7. **Ruleset:** add *Require code scanning results* with *High or higher*.

## Lab 10.10 Microsoft Defender for Cloud DevOps Security 🏢

1. Rights: *Contributor* on the subscription, and *Project Collection Administrator* with *Basic* access in Azure DevOps.
2. Azure portal → **Microsoft Defender for Cloud → Environment settings → Add environment → Azure DevOps**. Name, subscription, resource group and region → **Authorize** → select one project. Do the same for GitHub if you want both.
3. After some hours open **DevOps security**. Look at the repositories, their findings and the recommendations, for example *"Azure DevOps repositories should have secret scanning findings resolved"*.
4. **Scan infrastructure as code in the pipeline.** Install the Marketplace extension **Microsoft Security DevOps**, then:

   ```yaml
   # file: pipelines/msdo.yml
   # needs-extension: MicrosoftSecurityDevOps
   trigger: none

   pool:
     vmImage: windows-latest

   steps:
     - task: MicrosoftSecurityDevOps@1
       inputs:
         categories: IaC
   ```

   In GitHub:

   ```yaml
   # file: .github/workflows/msdo.yml
   name: msdo

   on: [workflow_dispatch]

   permissions:
     contents: read

   jobs:
     scan:
       runs-on: ubuntu-latest
       permissions:
         contents: read
         security-events: write
       steps:
         - uses: actions/checkout@v7
         - id: msdo
           uses: microsoft/security-devops-action@v1.12.1
           with:
             categories: IaC
         - uses: github/codeql-action/upload-sarif@v4
           with:
             sarif_file: ${{ steps.msdo.outputs.sarifFile }}
   ```

5. **Without a connector,** see the same kind of result on your computer:

   ```bash
   docker run --rm -v "$PWD/infra":/infra aquasec/trivy:latest config /infra
   ```

   Choose one finding. Is it a real risk for this lab, or acceptable? Write one sentence as the reason.
6. Remove the connector: Environment settings → ⋯ → Delete.

## Lab 10.11 Scanning strategy, SBOM and evidence

**A. Plan.** Put each scan in the right place. More than one place is possible:

| Scan | Commit | Pull request | Main | Weekly | Running system |
| --- | --- | --- | --- | --- | --- |
| Secrets | | | | | |
| Dependencies | | | | | |
| CodeQL | | | | | |
| Container image | | | | | |
| Infrastructure as code | | | | | |
| Licences | | | | | |

For each: does it **block** or only **inform**? Start with *inform*, clean up, then block **new** findings.

**B. SBOM** — the list of ingredients of your image:

```bash
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image --quiet --format cyclonedx node-api:1.0.0 > sbom.json && jq '.components | length' sbom.json
```

When the next *Log4Shell* appears, you search the SBOMs. You do not need to scan every server. Find Express: `jq '.components[] | select(.name=="express") | .version' sbom.json`

**C. Signed origin** in GitHub (public repository):

```yaml
# file: .github/workflows/attest.yml
name: attest

on: [workflow_dispatch]

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write
      attestations: write
    steps:
      - uses: actions/checkout@v7
      - run: tar -czf app.tgz node-api
      - uses: actions/attest-build-provenance@v4
        with:
          subject-path: app.tgz
      - uses: actions/upload-artifact@v7
        with:
          name: app
          path: app.tgz
```

```bash
gh run download --name app && gh attestation verify app.tgz --repo $GH_OWNER/az401-gh
```

Change one byte (`echo x >> app.tgz`) and verify again. It fails.

**D. Evidence for an auditor.** For one production release collect: work item, pull request with reviewer, test results, scan result, approval, and the person or identity that deployed. Use only links. How long did it take? If more than ten minutes, what is missing in your traceability?

## Clean up

Delete the identities, the vault, the service connections `sc-az401-manual` and `sc-ado`, the GitHub App, tokens and secrets. A vault stays recoverable after deletion (*soft delete*), so its name is reserved for some time:

```bash
az identity delete --name id-az401-pipeline --resource-group rg-az401 && az identity delete --name id-az401-github --resource-group rg-az401 && az keyvault delete --name $KV
```
