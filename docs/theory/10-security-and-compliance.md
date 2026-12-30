# Module 10 theory: Security and compliance

**Exam area:** Design and implement a security and compliance plan (15–20%)
**Practice this:** [Module 10 labs](../labs/10-security-and-compliance.md)

## 1. Authentication and authorization

**Authentication** proves who you are. **Authorization** decides what you may do. Automation needs both, without a person present.

Order of preference for pipelines:

1. **No secret**: managed identity or workload identity federation (OIDC)
2. Short-lived token from a trusted service (GitHub App, `GITHUB_TOKEN`, `System.AccessToken`)
3. Secret in Key Vault, rotated automatically
4. PAT with small scope and short life
5. Never: a password or key in code

### Service principals and managed identities

An **app registration** is the definition of an application in Entra ID. A **service principal** is its identity in a tenant. A **managed identity** is a service principal whose credentials Azure manages.

| | Service principal (app registration) | System-assigned managed identity | User-assigned managed identity |
| --- | --- | --- | --- |
| Credentials | Secret, certificate or **federated** | None to manage | None to manage |
| Life cycle | Independent | Deleted with the resource | Independent, shared by several resources |
| Works outside Azure | Yes | No | Yes, with a federated credential |
| Needs permission to create apps in Entra | Yes | No | No |
| Use for | External or multi-tenant software | One Azure resource | Several resources, **pipelines with federation** |

Decision: does the code run **on an Azure resource**? → managed identity. Outside Azure (GitHub, hosted agents)? → **federation** with a user-assigned identity or app registration. Only if federation is not possible → service principal with a certificate.

## 2. GitHub authentication

| | `GITHUB_TOKEN` | GitHub App | Fine-grained PAT | Classic PAT |
| --- | --- | --- | --- | --- |
| Belongs to | The workflow run | The app (an organization) | A user | A user |
| Life | Ends with the job | Installation token: 1 hour | You choose | You choose |
| Scope | This repository | Selected repositories and permissions | Selected repositories and permissions | Broad |
| Starts other workflows | No | Yes | Yes | Yes |
| Best for | Work in the same repository | **Automation across repositories** | Personal scripts | Avoid |

- Set the default `GITHUB_TOKEN` to **read-only** and raise it per job with `permissions:`. If you set one permission, all others become `none`.
- A GitHub App survives when an employee leaves; a PAT does not.
- Organizations can require approval for fine-grained PATs and block classic ones.

## 3. Azure DevOps authentication

| Method | Use |
| --- | --- |
| **Entra token / service principal / managed identity** | Applications and automation. The organization must be connected to Entra |
| `System.AccessToken` | From a pipeline to its own organization |
| **Azure DevOps service connection** (preview) | A pipeline accesses Azure DevOps with a workload identity instead of a PAT, also in another organization |
| PAT | When nothing else works |

**PAT rules:** smallest scope, one organization, short expiry, stored in a vault, rotated, revoked when not needed. Administrators can restrict creation, scope and lifetime by policy. **Global PATs** (valid for all organizations) are being retired: Microsoft's documentation gives January 27, 2027 as the date existing ones stop working. Azure DevOps OAuth apps are also deprecated in favour of Entra ID.

### Service connections

A service connection stores *how* a pipeline reaches an external system. To secure it:

- Use **workload identity federation**, not a secret.
- Scope to a **resource group**, not the subscription.
- Do **not** grant access to all pipelines. Authorize one by one.
- Add **approvals and checks** (branch control, required template).
- Use a separate connection and identity for each environment.
- Remove or disable unused connections. They can now be disabled manually or automatically.

## 4. Secretless authentication

```mermaid
sequenceDiagram
  participant P as Pipeline / workflow
  participant I as Token issuer
  participant E as Microsoft Entra ID
  participant A as Azure
  P->>I: Request a signed OIDC token for this run
  I-->>P: Token with issuer, subject, audience
  P->>E: Exchange the token
  E->>E: Match with the federated credential
  E-->>P: Short-lived Azure access token
  P->>A: Deploy
```

The **federated credential** says which issuer, subject and audience to trust. All must match exactly. No secret is stored anywhere.

| | Azure Pipelines | GitHub Actions |
| --- | --- | --- |
| Set up | Azure Resource Manager service connection, *workload identity federation* | Federated credential + `azure/login` |
| Issuer | New connections: `https://login.microsoftonline.com/<tenant>/v2.0` | `https://token.actions.githubusercontent.com` |
| Audience | `api://AzureADTokenExchange` | `api://AzureADTokenExchange` |
| Subject | Generated; copy it from the connection | Repository + branch, tag, PR or environment |
| Needed in YAML | `azureSubscription:` | `permissions: id-token: write` |

### Two changes you must know

1. **Azure DevOps issuer deprecated.** Connections that use `https://vstoken.dev.azure.com` retire on **July 1, 2027**. Convert them to the Entra issuer from the service connection page.
2. **GitHub immutable subjects.** Repositories created after **July 15, 2026** (and those renamed or transferred later) include numeric IDs in the subject:

| Format | Example |
| --- | --- |
| Previous | `repo:octo-org/octo-repo:ref:refs/heads/main` |
| Immutable | `repo:octo-org@123456/octo-repo@456789:ref:refs/heads/main` |

This prevents an attacker from registering a deleted name and getting your access. Many older tutorials show only the first form. If login fails with `AADSTS700213: No matching federated identity record found`, compare the subject in the error message with your credential.

Restrict the subject: `environment:production` is better than a branch because the approval must pass first.

## 5. Permissions and access levels

### Azure DevOps

- **Access level** = features. **Permission** = actions. **Security group** = the way to assign permissions.
- States: *Allow, Deny, Not set*, plus inherited values. **Deny normally wins**, with an exception: members of Project Collection Administrators are not blocked by Deny in most cases.
- Built-in groups: Readers, Contributors, Build Administrators, Project Administrators, Project Collection Administrators.
- Use Entra groups inside Azure DevOps groups. Avoid permissions for single users.
- **Limit job authorization scope to current project**, and **Protect access to repositories in YAML pipelines**, should be on. They keep a pipeline from reading everything.

### GitHub

- Organization roles: owner, member, security manager, billing manager.
- Repository roles: Read, Triage, Write, Maintain, Admin; custom roles in Enterprise.
- Assign to teams. **Outside collaborators** get access to single repositories.
- Enterprise Managed Users link accounts to Entra ID.

### Best practices

Least privilege · MFA and Conditional Access · few administrators · just-in-time elevation (PIM) · regular access review · audit log streamed to a SIEM · separation of duties: the author of a change does not approve it alone.

## 6. Managing sensitive information

### Azure Key Vault

| Object | Example |
| --- | --- |
| Secret | Connection string, API key |
| Key | Encryption or signing; never leaves the vault |
| Certificate | TLS certificate with automatic renewal |

- Use **Azure RBAC** for access. Pipeline role: **Key Vault Secrets User** (read values only).
- Keep **soft delete** and **purge protection** on.
- One vault per application and environment.
- Rotate automatically and alert before expiry (Event Grid).

### Ways to use a secret

| Method | When |
| --- | --- |
| App reads Key Vault with managed identity | **Best.** The pipeline never sees the secret |
| Key Vault reference in App Service or App Configuration | No code change |
| `AzureKeyVault@2` task | The pipeline itself needs the value |
| Variable group linked to Key Vault | Several pipelines need it |
| GitHub: `azure/login` + `az keyvault secret show` + `::add-mask::` | Workflows. The old `get-keyvault-secrets` action is no longer maintained |

### Secure files and GitHub secrets

- **Secure files** (Azure Pipelines Library): certificates, keystores, provisioning profiles, up to 10 MB. Use `DownloadSecureFile@1`; the file is removed after the job.
- **GitHub secrets**: text up to 48 KB. For a binary file, store it Base64 encoded. For larger files, commit it encrypted and store the passphrase as a secret.

### Preventing leakage

| Risk | Control |
| --- | --- |
| Secret in code | Push protection, pre-commit scan |
| Secret printed in a log | Automatic masking; never print; turn off `set -x` |
| Changed form of the secret (Base64, JSON) is not masked | Mask it yourself: `##vso[task.setsecret]` or `::add-mask::` |
| Secret on a command line | Pass it as an environment variable |
| Fork PR | No secrets for forks |
| Malicious change to the pipeline | Checks on resources, `CODEOWNERS`, `extends` templates |
| Secret in an artifact or image layer | Scan artifacts; BuildKit secrets |
| Malicious task or action | Pin to SHA, allow list |

**After a leak:** revoke → rotate → check logs for use → remove from history → fix the cause.

## 7. Scanning strategy

| Scan | Finds | When |
| --- | --- | --- |
| **Secret scanning** | Keys and tokens | On push (block) and full history |
| **SCA / dependency** | Known vulnerable or malicious packages, licenses | Every PR, and daily: new CVEs appear without a code change |
| **SAST / code scanning** | SQL injection, XSS, unsafe code | PR and weekly |
| **IaC scanning** | Open storage, missing encryption | PR |
| **Container scanning** | OS and library CVEs | Before push, and in the registry |
| **DAST** | Problems in the running app | After deployment to test |

Strategy: scan early, **block only on new high-severity problems**, set deadlines for the rest by severity, assign owners, record exceptions with an expiry date. Blocking everything on the first day makes people switch the scanner off.

Prioritise with more than CVSS: is the code reachable? Is it exposed to the internet? What is the **EPSS** probability that it will be exploited?

## 8. GitHub Advanced Security

It is sold as two products, for GitHub and for Azure DevOps, billed per **active committer**:

| Product | Contains |
| --- | --- |
| **Secret Protection** | Secret scanning, **push protection**, security overview |
| **Code Security** | Dependency scanning, **CodeQL** code scanning, third-party results (SARIF), security overview |

| | For Azure DevOps | For GitHub |
| --- | --- | --- |
| Enable | Repository, project or organization settings | Repository, organization or enterprise settings |
| Works with | Azure Repos **Git** in Azure DevOps Services only | GitHub repositories. Many features are free for public ones |
| Code scanning | Default setup (default branch, no YAML) or advanced setup with tasks | Default or advanced setup |
| Tasks / actions | `AdvancedSecurity-Codeql-Init@1`, `-Autobuild@1`, `-Analyze@1`, `AdvancedSecurity-Dependency-Scanning@1` | `github/codeql-action`, `dependency-review-action` |
| Dependency updates | Alerts, malware alerts, EPSS data | Dependabot alerts and update PRs |
| AI fix | **Autofix** (agentic, public preview) | **Copilot Autofix** |
| Gate | Advanced Security status check in branch policy | Ruleset: require code scanning results |

CodeQL **default setup** scans the default branch on a schedule and is quick to enable. Choose **advanced setup** to scan every PR, use custom queries, control the build, or scan Go and Swift.

A push blocked by push protection can be bypassed with a reason. The bypass is recorded.

An AI fix is a suggestion. Tests and a person must confirm it.

## 9. Microsoft Defender for Cloud DevOps Security

Defender for Cloud gives the security team **one view** over Azure DevOps, GitHub and GitLab, together with Azure resources.

- Connect: Defender for Cloud → **Environment settings** → *Add environment* → Azure DevOps or GitHub.
- Rights for Azure DevOps: *Contributor* on the subscription, *Project Collection Administrator* and at least *Basic* access in the organization.
- Inventory, posture recommendations and results are shown for each repository.
- With Defender CSPM: **code-to-cloud mapping** links a running container to its pipeline and source, attack path analysis, and **PR annotations**.
- **Microsoft Security DevOps** (`MicrosoftSecurityDevOps@1` task or `microsoft/security-devops-action`) runs open-source scanners such as Trivy, Checkov, Template Analyzer and Bandit.

| | Advanced Security | Defender for Cloud DevOps Security |
| --- | --- | --- |
| Main user | Developer | Security team |
| Place | Repository and PR | Azure portal |
| Strength | Deep code, dependency and secret scanning | Overview over many platforms, connection to cloud risk |

They complement each other: Defender shows Advanced Security findings.

## 10. Compliance

Show evidence automatically: branch policies (four-eyes), linked work items (reason for change), pipeline logs and approvals (who released), SBOM and **artifact attestations** (what was shipped), and streamed audit logs. Azure Policy enforces rules on resources; a **required template** enforces rules on pipelines.

## 11. Exam cues

- "Hosted agent deploys to Azure with no secret" → **workload identity federation**.
- "Code runs on an Azure VM" → **managed identity**.
- "Several VMs share one identity" → **user-assigned** managed identity.
- "Automation across many GitHub repositories" → **GitHub App**.
- "Certificate file for signing in a pipeline" → **secure file**.
- "Block secrets before they reach the repository" → **push protection**.
- "Security team wants one view of GitHub and Azure DevOps" → **Defender for Cloud**.
- "Scan Azure Repos on every PR with CodeQL" → **advanced setup** in the pipeline.
- "`id-token: write` missing" → OIDC login fails.

## 12. Check yourself

1. A workflow has `permissions: contents: read` and OIDC login fails. Why?
2. Why is dependency scanning needed even when the code has not changed?
3. What makes a user-assigned identity useful for pipelines?
4. A masked secret is Base64 encoded by a script and printed. Is it safe?

<details><summary>Answers</summary>

1. `id-token: write` is missing. Listing one permission sets the others to none.
2. New vulnerabilities are published for versions you already use.
3. It has its own life cycle, can hold federated credentials, and does not need rights to create app registrations.
4. No. Masking matches the original text only.
</details>

## Sources

- [Workload identity service connections](https://learn.microsoft.com/en-us/azure/devops/pipelines/release/configure-workload-identity)
- [OpenID Connect reference (GitHub)](https://docs.github.com/en/actions/reference/security/oidc)
- [Configure Advanced Security for Azure DevOps](https://learn.microsoft.com/en-us/azure/devops/repos/security/configure-github-advanced-security-features)
- [Use personal access tokens](https://learn.microsoft.com/en-us/azure/devops/organizations/accounts/use-personal-access-tokens-to-authenticate)
- [Defender for Cloud DevOps security](https://learn.microsoft.com/en-us/azure/defender-for-cloud/defender-for-devops-introduction)
