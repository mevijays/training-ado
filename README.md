# Azure DevOps training
## AZ-401: Designing and Implementing Microsoft Agentic DevOps Solutions

> Microsoft has introduced exam **AZ-401** and the **Microsoft Certified: Agentic DevOps Engineer Expert** certification. Exam **AZ-400** and the **DevOps Engineer Expert** certification retire on **February 1, 2027**.

## Exam overview

- Certification path ([as announced by Microsoft](https://techcommunity.microsoft.com/blog/skills-hub-blog/new-microsoft-certified-agentic-devops-engineer-expert/4528356))
  - Pass AZ-401: Designing and Implementing Microsoft Agentic DevOps Solutions
  - Also pass one of: GH-300 (GitHub Copilot) or AZ-104 (Microsoft Azure Administrator)
- Exam status: beta, with general availability announced for December 2026
- Passing score: 700
- Audience
  - Developers or infrastructure administrators with strong skills in at least one of these areas
  - Practical experience with YAML, KQL and Bicep
  - Experience with both Azure DevOps and GitHub, including Microsoft and GitHub AI tools
- Skills measured

| Skill area | Weight | Training modules |
| --- | --- | --- |
| Design and implement processes and communications | 15–20% | 1, 3, 4 |
| Design and implement a source control strategy | 10–15% | 2 |
| Design and implement build and release pipelines | 35–40% | 5, 6, 7, 8, 9 |
| Design and implement a security and compliance plan | 15–20% | 10 |
| Implement an instrumentation strategy | 15–20% | 11 |

## Training Modules
# Module 1: Introduction to DevOps, Azure DevOps and Agentic DevOps

- What is DevOps?
- Principles and benefits
- DevOps practices (CI/CD, Infrastructure as Code, etc.)
- DevOps culture and collaboration
- Introduction to Azure DevOps
- Overview of Azure DevOps services (Azure Boards, Azure Repos, Azure Pipelines, Azure Test Plans, Azure Artifacts)
- Navigating the Azure DevOps portal
- Creating an Azure DevOps organization and project
- Configuring projects in Azure DevOps and GitHub, including Azure DevOps teams
- Introduction to Agentic DevOps
  - AI-assisted DevOps with GitHub Copilot
  - Agents, skills and loops
  - Model Context Protocol (MCP) and MCP servers

# Module 2: Version Control with Git

- Introduction to Git
- What is version control and why it's important
- Basic Git concepts (repository, commit, branch, merge)
- Essential Git Commands
  - `git init`, `git clone`, `git add`, `git commit`, `git push`, `git pull`, `git status`
  - `git branch`, `git checkout`, `git merge`
  - `git log`
  - `git diff`
- Working with Remotes (GitHub/Azure Repos)
  - Connecting to remote repositories
  - Pushing and pulling changes
  - Forking and contributing to projects
- Resolving Merge Conflicts
  - Understanding merge conflicts
  - Strategies for resolving conflicts
- Branching Strategies
  - Trunk-based, feature branch and release branch
  - Git flow and GitHub flow
  - Git worktree for parallel work
- Pull Request Workflows
  - Branch policies and branch protection rules
  - Branch merging restrictions
  - Branch policies and protection rules for GitHub Copilot
- Managing Repositories
  - Configuring permissions and tags
  - Traceability: code quality, code coverage and deep links to work items or issues
  - Git hooks for automatic code checks
  - Recovering or removing specific data with Git commands
  - Repository migration from Azure DevOps to GitHub

# Module 3: Agile Planning and Collaboration with Azure Boards

- Agile Fundamentals
  - Agile principles and values
  - Scrum framework overview
  - Kanban methodology
- Azure Boards for Project Management
  - Creating work items (user stories, tasks, bugs)
  - Managing backlogs and sprints
  - Tracking progress with Kanban boards and task boards
  - Customizing work item types and workflows
  - AI-assisted work item management
- Traceability and Flow of Work
  - Structuring the flow of work across plan, build, deploy and operate phases
  - Designing feedback cycles and notifications
  - Traceability across repositories, bugs and quality
- Success Metrics for DevOps
  - Translating business KPIs into metrics for planning, development, testing, delivery, operations and security
  - Querying success metrics with AI-assisted tools

# Module 4: Collaboration, Documentation and AI Integrations

- Collaboration and Communication in Azure Boards
  - Using discussions and mentions
  - Integrating with Microsoft Teams
- Documenting a Project with AI-assisted tools
  - Wikis, READMEs and process diagrams
  - Change logs, releases, licenses and code owners
- Agentic Development
  - Specifying requirements and restrictions for agents, skills and loops
- MCP Servers and Integrations
  - Configuring the Azure DevOps MCP Server and GitHub MCP Server
  - Integration using webhooks, MCP servers and skills
  - Integrating Azure Boards with GitHub repositories using MCP

# Module 5: Software development and Build tools

- Java backend application building with maven.
- What is maven and gradle? Understanding pom.xml and settings.xml
- What are artifact repositories and how do we store artifacts to them.
- Nodejs and npm build to frontend application.
- Nuget and dotnet packages
- Building docker images and understanding dockerfile for containerisation.
- Docker registry ACR, dockerhub, harbor.

# Module 6: Building and Testing Applications with Azure Pipelines and GitHub Actions

- Continuous Integration (CI)
  - Understanding CI principles
  - Creating build pipelines
  - Defining build tasks (build, test, package)
- Writing YAML pipelines and workflows
  - Workflow syntax and azure devops pipeline tasks
  - Developing pipelines in YAML using GitHub Copilot
  - Pipeline trigger rules
  - Job execution order, parallelism and multi-stage pipelines
  - Variables, parameters and variable groups
  - Reusable pipeline elements: YAML templates and task groups
  - Checks and approvals using YAML-based environments
- Agents and Runners
  - Selecting between Azure Pipelines and GitHub Actions
  - Microsoft-hosted and self-hosted agents, GitHub-hosted and self-hosted runners
  - Private self hosted agent.
  - Designing agent infrastructure: cost, tool selection, licenses, connectivity and maintainability
  - Integrating Azure Pipelines with GitHub repositories
- Testing Strategy
  - Understanding functional and non functional testing.
  - Local, unit, integration and load tests
  - Azure Load Testing
  - Quality and release gates
  - Configuring test tasks and test agents, and documenting test results
  - Code coverage analysis
  - Implementing tests, gates and code coverage using GitHub Copilot and MCP servers
- Maintaining Pipelines
  - Monitoring pipeline health: failure rate, duration and flaky tests
  - Optimizing for cost, time, performance and reliability
  - Retention strategy for pipeline artifacts and dependencies

# Module 7: Deployments and Infrastructure as Code (IaC)

- Continuous Delivery (CD)
  - Understanding CD principles
  - Creating release pipelines
  - Deploying to various environments (development, staging, production)
- Deployment Strategies
  - Blue-green, canary, ring, progressive exposure and A/B testing
  - Feature flagging in azure cloud
  - Minimizing downtime with load balancing, deployment slot swap and rolling deployments
  - Reliable ordering of dependency deployments
  - Hotfix path planning
  - Deployment resiliency
- Deploying containers, binaries, scripts and database tasks
  - Azure Kubernetes services and its authentication/connection with Azure pipeline.
  - Using Azure container registry for container image publishing.
  - Containerising java application end to end with Azure CICD pipeline.
- Infrastructure as Code (IaC)
  - Introduction to IaC concepts
  - IaC and configuration management strategy
  - Configuration management for application infrastructure
  - Provisioning infrastructure with Azure Pipelines using Bicep and Terraform

# Module 8: Managing Packages with Azure Artifacts and GitHub Packages

- Introduction to Azure Artifacts and GitHub Packages
- Understanding package management
- Creating and managing feeds, views and upstream sources
- Working with Different Package Types
  - NuGet, npm, Maven, Python packages
- Publishing and consuming packages
- Versioning Strategy
  - Semantic versioning (SemVer) and date-based versioning (CalVer)
  - Versioning dependencies and pipeline artifacts
- Integrating Artifacts with Pipelines
  - Using artifacts in build and release pipelines

# Module 9: GitHub Actions and GitHub Agentic Workflows

- Writing workflows and understanding syntax.
- Selfhosted runner and runner concepts
- Managing secrets and environment approvals
- Reusable workflows and actions
- GitHub Agentic Workflows
  - Designing and implementing agentic workflows

# Module 10: Security and Compliance

- Authentication and Authorization
  - Microsoft Entra service principals vs. managed identities
  - GitHub Apps, `GITHUB_TOKEN` and personal access tokens
  - Azure DevOps service connections and personal access tokens
  - Secretless authentication in Azure Pipelines and GitHub Actions
- Security in Azure DevOps and GitHub
  - Managing users, permissions and access levels
  - Implementing security best practices
- Managing Sensitive Information
  - Managing secrets, keys and certificates
  - Integrating Azure Key Vault with Azure Pipelines and GitHub Actions
  - Azure Pipelines secure files and GitHub secrets
  - Preventing leakage of sensitive information in pipelines and workflows
- Security and Compliance Scanning
  - Strategy for security, vulnerability and compliance scanning
  - Dependency, code and secret scanning with GitHub Advanced Security for GitHub and Azure DevOps
  - Connecting Microsoft Defender for Cloud DevOps Security to Azure DevOps and GitHub

# Module 11: Monitoring and Instrumentation with AI agents

- Monitoring Azure DevOps and GitHub
  - Dashboards and widgets: flow of work, cycle time, lead time and time to recovery
  - Analyzing pipeline and test results
  - Integrating Azure Monitor and Log Analytics with Azure DevOps and GitHub
  - GitHub insights and charts
  - Alerts for events in Azure Pipelines and GitHub Actions
- Monitoring Azure Workloads using AI agents
  - Deploying and configuring Azure Copilot Observability Agent
  - Deploying and configuring Azure SRE Agent
  - Investigating and resolving issues raised by Azure SRE Agent
- Analyzing Metrics using AI agents
  - Infrastructure performance: CPU, memory, disk and network
  - Application performance using telemetry and instrumentation data
  - Distributed tracing with Azure Monitor Application Insights
  - Configuring, collecting and managing GitHub Copilot agent logs
  - Querying logs using natural language or basic Kusto Query Language (KQL)

# Module 12: Live project works

- End to End backend development (java api ) automation in azure devops workflow.
- End to End Frontend development (nodejs react ) automation in azure devops workflow.
- Extending Azure DevOps using the Azure DevOps Marketplace
- Agentic DevOps use cases with GitHub Copilot, the Azure DevOps MCP Server and Azure SRE Agent

## Exam materials update
- [AZ-401 exam page](https://learn.microsoft.com/en-us/credentials/certifications/exams/az-401/)
- [Certification: Agentic DevOps Engineer Expert](https://learn.microsoft.com/en-us/credentials/certifications/agentic-devops-engineer-expert/)
- [Study guide AZ401](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-401)
- [Exam sandbox](https://go.microsoft.com/fwlink/?linkid=2226877)
- [Instructor-led course AZ-401T00](https://learn.microsoft.com/en-us/training/courses/az-401t00) (listed as available from December 15, 2026)
- [Learning path: Optimize DevOps with AI agents on Azure](https://learn.microsoft.com/en-us/training/paths/optimize-devops-ai-agents-azure/)

## Documentation for new AZ-401 topics
- [Azure DevOps MCP Server](https://learn.microsoft.com/en-us/azure/devops/mcp-server/mcp-server-overview?view=azure-devops)
- [GitHub Agentic Workflows](https://docs.github.com/en/copilot/concepts/agents/about-github-agentic-workflows)
- [Azure SRE Agent](https://learn.microsoft.com/en-us/azure/sre-agent/overview)
- [Azure Copilot Observability Agent](https://learn.microsoft.com/en-us/azure/azure-monitor/aiops/observability-agent-overview)
- [GitHub Advanced Security for Azure DevOps](https://learn.microsoft.com/en-us/azure/devops/repos/security/configure-github-advanced-security-features?view=azure-devops)

## [Lab guide for AZ-401 topics](https://microsoftlearning.github.io/mslearn-devops/)
