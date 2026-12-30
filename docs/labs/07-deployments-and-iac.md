# Module 7 labs: deployments and infrastructure as code

**Theory:** [Module 7](../theory/07-deployments-and-iac.md) · **Before you start:** [Lab 0](00-setup.md), with the [Azure service connection](00-setup.md#08-azure-service-connection-) for labs marked 💰

| Lab | Topic |
| --- | --- |
| 7.1 | Release to App Service with a slot swap 💰 |
| 7.2 | Blue-green and canary, simulated on your computer |
| 7.3 | Ring deployment and progressive exposure |
| 7.4 | Release gates and checks |
| 7.5 | Feature flags (local, then Azure 💰) |
| 7.6 | A/B test |
| 7.7 | Rolling deployment in Kubernetes |
| 7.8 | Load balancing and failure of an instance |
| 7.9 | Reliable order of dependencies; expand and contract |
| 7.10 | Hotfix path |
| 7.11 | Resiliency and rollback |
| 7.12 | Java to AKS with ACR 💰 |
| 7.13 | Database deployment 💰 |
| 7.14 | Scripts and binaries on a VM |
| 7.15 | Bicep pipeline 💰 |
| 7.16 | Terraform pipeline 💰 |
| 7.17 | Configuration management and drift 💰 |
| 7.18 | Classic release pipeline |

Labs without 💰 need no Azure subscription.

**Once, as owner of the subscription,** register the resource providers. The service connection may only use `rg-az401`, so it cannot do this:

```bash
for p in Microsoft.Web Microsoft.Insights Microsoft.OperationalInsights Microsoft.ContainerRegistry Microsoft.ContainerService Microsoft.Sql Microsoft.Storage Microsoft.AppConfiguration Microsoft.KeyVault; do az provider register --namespace $p; done
```

## Lab 7.1 Release to App Service with a slot swap 💰

**Goal:** build once, deploy to a staging slot, test it, get approval, swap without downtime, and swap back when production is unhealthy.

1. Create the web app. `S1` is needed for slots and is billed by the hour:

   ```bash
   az deployment group create --name webapp --resource-group rg-az401 --template-file infra/bicep/webapp.bicep --parameters prefix=az401 environmentName=prod
   ```

2. Save the name in a variable group:

   ```bash
   APP=$(az deployment group show --name webapp --resource-group rg-az401 --query properties.outputs.appName.value -o tsv) && az pipelines variable-group create --name lab-webapp --variables webAppName=$APP
   ```

3. Create the environments, and add an **Approval** to `web-production` ([Lab 6.8](06-ci-pipelines-and-testing.md#lab-68-environments-approvals-and-checks)):

   ```bash
   ./scripts/create-environments.sh web-staging web-production
   ```

4. ```yaml
   # file: templates/smoke-test.yml
   parameters:
     - name: url
       type: string

   steps:
     - script: |
         for i in $(seq 1 20); do
           if curl -fsS --max-time 5 "${{ parameters.url }}/healthz"; then echo " healthy"; exit 0; fi
           echo "Attempt $i failed"; sleep 6
         done
         echo "##vso[task.logissue type=error]${{ parameters.url }} is not healthy"
         exit 1
       displayName: Smoke test
   ```

   ```yaml
   # file: pipelines/web-release.yml
   trigger:
     branches:
       include: [main]
     paths:
       include: [node-api]

   pool:
     vmImage: ubuntu-latest

   variables:
     - group: lab-webapp
     - name: azureConnection
       value: sc-azure-labs

   stages:
     - stage: Build
       jobs:
         - job: Build
           steps:
             - task: UseNode@1
               inputs:
                 version: '24.x'
             - script: |
                 npm ci
                 npm run test:ci
                 npm prune --omit=dev
               workingDirectory: node-api
               displayName: Test, then keep production packages only
             - task: PublishTestResults@2
               condition: succeededOrFailed()
               inputs:
                 testResultsFormat: JUnit
                 testResultsFiles: node-api/test-results/junit.xml
             - script: zip -qr $(Build.ArtifactStagingDirectory)/api.zip package.json src node_modules
               workingDirectory: node-api
               displayName: Package
             - publish: $(Build.ArtifactStagingDirectory)/api.zip
               artifact: api

     - stage: Staging
       jobs:
         - deployment: Deploy
           environment: web-staging
           strategy:
             runOnce:
               deploy:
                 steps:
                   - task: AzureWebApp@1
                     displayName: Deploy to the staging slot
                     inputs:
                       azureSubscription: $(azureConnection)
                       appType: webAppLinux
                       appName: $(webAppName)
                       deployToSlotOrASE: true
                       resourceGroupName: rg-az401
                       slotName: staging
                       package: $(Pipeline.Workspace)/api/api.zip
                       appSettings: -APP_VERSION $(Build.BuildNumber)
                   - checkout: self
                   - template: ../templates/smoke-test.yml
                     parameters:
                       url: https://$(webAppName)-staging.azurewebsites.net

     - stage: Production
       condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
       jobs:
         - deployment: Swap
           environment: web-production
           strategy:
             runOnce:
               deploy:
                 steps:
                   - checkout: none
                   - task: AzureAppServiceManage@0
                     displayName: Swap staging and production
                     inputs:
                       azureSubscription: $(azureConnection)
                       Action: Swap Slots
                       WebAppName: $(webAppName)
                       ResourceGroupName: rg-az401
                       SourceSlot: staging
                       SwapWithProduction: true
               routeTraffic:
                 steps:
                   - checkout: none
                   - template: ../templates/smoke-test.yml
                     parameters:
                       url: https://$(webAppName).azurewebsites.net
               on:
                 failure:
                   steps:
                     - checkout: none
                     - task: AzureAppServiceManage@0
                       displayName: Swap back
                       inputs:
                         azureSubscription: $(azureConnection)
                         Action: Swap Slots
                         WebAppName: $(webAppName)
                         ResourceGroupName: rg-az401
                         SourceSlot: staging
                         SwapWithProduction: true
   ```

5. Before you approve, start this in a second terminal. It shows any failed request during the swap:

   ```bash
   URL=https://$(az webapp list --resource-group rg-az401 --query "[0].defaultHostName" -o tsv); while true; do curl -s -m 5 -w ' %{http_code}\n' $URL/ | cut -c1-120; sleep 1; done
   ```

6. **Expected result:** `version` changes to the new build number, `slot` stays `production` (it is a slot setting), and every line ends with `200`.
7. **Break it.** Change `/healthz` in `node-api/src` to return status 500 and push. *Staging* fails, and production is never touched. That is the value of testing **before** the swap.

**Questions:** Why is the package not built again for production? Where is the old version after the swap? (In the staging slot, ready to swap back.)

## Lab 7.2 Blue-green and canary, simulated on your computer

Two versions run behind a proxy. You need Docker and the image from [Lab 5.7](05-build-tools.md).

```bash
docker build -t node-api:1.0.0 node-api && ./strategies/run.sh start
```

| Step | Command | Expected result of `./strategies/run.sh measure` |
| --- | --- | --- |
| Start | – | 200 × blue |
| **Blue-green:** switch everything | `./strategies/run.sh weight 100` | 200 × green |
| Roll back in a second | `./strategies/run.sh weight 0` | 200 × blue |
| **Canary:** 10% | `./strategies/run.sh weight 10` | about 20 × green |
| Continue | `weight 25`, `weight 50`, `weight 100` | the share grows |

Decide **before** the test: which number would make you stop the canary? For example: error rate above 1% for 5 minutes.

Finish with `./strategies/run.sh stop`.

**The same in App Service 💰:** send 10% of the visitors to the staging slot:

```bash
az webapp traffic-routing set --resource-group rg-az401 --name $APP --distribution staging=10
```

A visitor stays in the same slot because of the cookie `x-ms-routing-name`. Open `https://<app>/?x-ms-routing-name=staging` to choose the slot yourself. End the test with `az webapp traffic-routing clear --resource-group rg-az401 --name $APP`.

## Lab 7.3 Ring deployment and progressive exposure

```yaml
# file: pipelines/rings.yml
trigger: none

parameters:
  - name: rings
    type: object
    default:
      - { name: Internal, environment: ring-0, wait: 0 }
      - { name: EarlyUsers, environment: ring-1, wait: 1 }
      - { name: Everyone, environment: ring-2, wait: 1 }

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

  - ${{ each ring in parameters.rings }}:
      - stage: ${{ ring.name }}
        jobs:
          - job: Observe
            displayName: Observe the ring before
            pool: server
            steps:
              - task: Delay@1
                inputs:
                  delayForMinutes: '${{ ring.wait }}'
          - deployment: Deploy
            dependsOn: Observe
            environment: ${{ ring.environment }}
            strategy:
              runOnce:
                deploy:
                  steps:
                    - script: echo "Deploy $(cat $(Pipeline.Workspace)/app/version.txt) to ${{ ring.name }}"
```

1. `./scripts/create-environments.sh ring-0 ring-1 ring-2`, then run it. The stages come from the parameter.
2. Add an approval to `ring-2` only.
3. Add a fourth ring by changing **only the parameter**.
4. **Compare:** canary = a random share of the traffic for minutes or hours. Ring = known groups of users for days. Which one fits a mobile app? A payment API?

## Lab 7.4 Release gates and checks

**Goal:** let data decide, before and after the approval.

1. Get the ID of the query *Open bugs* that you saved in [Lab 3.6](03-azure-boards.md): Boards → Queries → open it → the ID is in the address.
2. ```yaml
   # file: pipelines/gates.yml
   trigger: none

   variables:
     openBugsQuery: 00000000-0000-0000-0000-000000000000   # your query ID

   stages:
     - stage: Gate
       jobs:
         - job: Bugs
           pool: server
           steps:
             - task: queryWorkItems@0
               displayName: No open bugs
               inputs:
                 queryId: $(openBugsQuery)
                 maxThreshold: '0'

     - stage: Production
       jobs:
         - deployment: Deploy
           pool:
             vmImage: ubuntu-latest
           environment: gated-production
           strategy:
             runOnce:
               deploy:
                 steps:
                   - script: echo "Deployed"
   ```

3. Run it with an open bug, then close the bug and run it again.
4. **Move the gate to the environment,** so that the YAML cannot skip it. `./scripts/create-environments.sh gated-production`, then **Approvals and checks → +**:

   | Check | Configuration |
   | --- | --- |
   | **Invoke REST API** | First create a *Generic* service connection `status-page` with the URL `https://www.githubstatus.com`. Method GET, URL suffix `/api/v2/status.json`, success criteria `eq(root['status']['indicator'], 'none')` |
   | **Query Azure Monitor alerts** 💰 | Subscription, resource group `rg-az401`, no active alerts |

   Set **Time between evaluations** to 5 minutes and a **timeout** of 30 minutes.
5. **Expected result:** the stage shows each check and its result. A failed check is evaluated again until the timeout.
6. **Where does each gate belong?**

   | Gate | Before the deployment | After it |
   | --- | --- | --- |
   | No open critical bugs | | |
   | No alerts for 15 minutes | | |
   | Approval by the product owner | | |
   | Smoke test | | |

A check with its own logic calls an **Azure Function**, best in *callback* mode: the function answers when it is finished, so that nothing waits and polls.

## Lab 7.5 Feature flags (local, then Azure 💰)

**A. Local.** The code uses the same library as in Azure:

```bash
cd feature-flags && npm install && npm run local
```

Look at `flags.json`. **Expected result:** internal users 100%, beta users about 55%, all others about 10%.

1. Run it again. Do the same users see the feature? Yes. The user ID decides, not chance.
2. Set `DefaultRolloutPercentage` to 50, then 100. That is **progressive exposure** without a deployment.
3. Set `"enabled": false`. That is the **kill switch**.

**B. Azure App Configuration.** The *Free* tier is enough:

```bash
CFG=appcs-az401-$RANDOM && az appconfig create --name $CFG --resource-group rg-az401 --location $LOCATION --sku Free
```

```bash
az role assignment create --assignee $(az ad signed-in-user show --query id -o tsv) --role "App Configuration Data Owner" --scope $(az appconfig show --name $CFG --query id -o tsv)
```

```bash
az appconfig feature set --name $CFG --feature NewCheckout --auth-mode login --yes
```

```bash
APPCONFIG_ENDPOINT=https://$CFG.azconfig.io npm run azure
```

A new role can need a few minutes. In the portal open **Feature manager → NewCheckout**, add a **Targeting filter** (group `beta` 50%, default 10%), and watch the program output change **without a restart**.

**C. Release by pipeline:**

```yaml
# file: pipelines/flag.yml
trigger: none

parameters:
  - name: store
    type: string
  - name: feature
    type: string
    default: NewCheckout
  - name: state
    type: string
    values: ['enable', 'disable']

pool:
  vmImage: ubuntu-latest

steps:
  - checkout: none
  - task: AzureCLI@3
    displayName: ${{ parameters.state }} ${{ parameters.feature }}
    inputs:
      connectionType: azureRM
      azureSubscription: sc-azure-labs
      scriptType: bash
      scriptLocation: inlineScript
      inlineScript: az appconfig feature ${{ parameters.state }} --name "$STORE" --feature "$FEATURE" --auth-mode login --yes
    env:
      STORE: ${{ parameters.store }}
      FEATURE: ${{ parameters.feature }}
```

Give the identity of `sc-azure-labs` the role *App Configuration Data Owner* on the store. **Contributor is not enough:** it manages the store, not the data in it.

**D. Clean up the flag.** Write a task *"Remove flag NewCheckout"* with a date. Old flags are technical debt.

## Lab 7.6 A/B test

`npm run local` also shows the variants of `ButtonColour`: about half of the users see each colour.

1. **Write the test before you look at data:** *"The green button increases completed orders by at least 5%. We measure for 14 days. We stop if the error rate rises by 1%."*
2. **Calculate with invented results:**

   | Variant | Users | Orders | Rate |
   | --- | --- | --- | --- |
   | Blue | 5,140 | 257 | |
   | Green | 4,860 | 292 | |

   <details><summary>Result</summary>5.0% and 6.0%: a relative increase of 20%. With this number of users the difference is probably not chance (z ≈ 2.2), but check the other goals too.</details>

3. **Canary or A/B test?** A canary asks *"Does it work?"*. An A/B test asks *"Is it better?"*.

In Azure, send feature evaluations to Application Insights with the telemetry support of the feature management library and compare variants with KQL.

## Lab 7.7 Rolling deployment in Kubernetes

Use a cluster on your computer (Docker Desktop → Kubernetes, or [kind](https://kind.sigs.k8s.io)), or the AKS cluster of Lab 7.12.

> **Check the cluster first.** If you also use `kubectl` at work, a wrong context changes a real system. Use a separate file for the labs:

```bash
export KUBECONFIG=~/.kube/az401 && kind create cluster --name az401 && kind load docker-image node-api:1.0.0 --name az401 && kubectl config current-context
```

**Expected result:** `kind-az401`. If you see another name, stop.

1. ```bash
   kubectl apply -f k8s/web.yaml && kubectl rollout status deployment/web
   ```

2. Send requests from inside the cluster in the background:

   ```bash
   kubectl run load --image=curlimages/curl --restart=Never --command -- sh -c 'f=0; n=0; while [ $n -lt 600 ]; do curl -sf -m 2 http://web/ > /dev/null || f=$((f+1)); n=$((n+1)); sleep 0.1; done; echo "requests $n failed $f"'
   ```

3. **New version:** `kubectl set env deployment/web APP_VERSION=2.0.0 && kubectl rollout status deployment/web`
4. **Bad version:** `kubectl set image deployment/web api=node-api:does-not-exist`, then `kubectl get pods -l app=web`. Old pods keep running because of `maxUnavailable: 0`.
5. **Undo:** `kubectl rollout undo deployment/web && kubectl rollout history deployment/web`
6. `kubectl logs load` after about 90 seconds. The goal is `failed 0`.
7. Remove the `readinessProbe` and the `preStop` part, apply, and repeat steps 2 and 3. Do requests fail now? These two settings make a rolling update safe, not the strategy alone.

Clean up: `kind delete cluster --name az401 && unset KUBECONFIG`.

## Lab 7.8 Load balancing and failure of an instance

1. ```bash
   ./strategies/run.sh start && ./strategies/run.sh weight 50 && ./strategies/run.sh measure
   ```

2. Stop one instance and measure again: `docker stop green && ./strategies/run.sh measure`. **Expected result:** 200 answers from *blue*, no error. The proxy tries the next server.
3. Now add slowness instead of a stop: `docker start green && docker pause green`, then `measure`. What is different? The proxy must wait for a timeout. A health check must therefore find **slow** servers, not only dead ones. `docker unpause green` ends it.
4. **Choose the Azure service:**

   | Need | Service |
   | --- | --- |
   | TCP inside a virtual network | |
   | HTTP with paths and WAF in one region | |
   | HTTP for users on all continents | |
   | Send users to another region by DNS | |

   <details><summary>Answers</summary>Load Balancer; Application Gateway; Front Door; Traffic Manager.</details>

## Lab 7.9 Reliable order of dependencies; expand and contract

**A. Order in one pipeline**

```yaml
# file: pipelines/ordered.yml
trigger: none

pool:
  vmImage: ubuntu-latest

stages:
  - stage: Infrastructure
    jobs:
      - job: Deploy
        steps: [{ script: echo "Bicep" }]

  - stage: Database
    dependsOn: Infrastructure
    jobs:
      - job: Expand
        steps: [{ script: echo "Add new column; the old API still works" }]

  - stage: Api
    dependsOn: Database
    jobs:
      - job: Deploy
        steps:
          - script: echo "Deploy API"
          - script: |
              for i in $(seq 1 5); do echo "is /healthz ready? attempt $i"; done
            displayName: Wait until the API is ready

  - stage: Web
    dependsOn: Api
    jobs:
      - job: Deploy
        steps: [{ script: echo "Deploy front end" }]
```

**B. Order between pipelines.** The front end starts after the API pipeline has finished *Staging*:

```text
resources:
  pipelines:
    - pipeline: api
      source: lab-web-release
      trigger:
        stages: [Staging]
```

**C. Expand and contract, with a real database.** Rename the column `email` to `contact_email` without a moment in which one of the two application versions fails:

```bash
docker run -d --rm --name pg -e POSTGRES_PASSWORD=lab postgres:17-alpine && sleep 5 && docker exec pg psql -U postgres -c "create table customer(id serial primary key, email text not null); insert into customer(email) values ('a@example.com');"
```

1. **Expand.** Both columns exist, and a trigger copies the value from old writers:

   ```bash
   docker exec pg psql -U postgres -c "alter table customer add column contact_email text; update customer set contact_email = email; alter table customer alter column email drop not null; create function sync_email() returns trigger language plpgsql as 'begin new.contact_email := coalesce(new.contact_email, new.email); new.email := coalesce(new.email, new.contact_email); return new; end'; create trigger sync_email before insert on customer for each row execute function sync_email();"
   ```

2. **Old and new version write at the same time:**

   ```bash
   docker exec pg psql -U postgres -c "insert into customer(email) values ('old-app@example.com'); insert into customer(contact_email) values ('new-app@example.com');" -c "select * from customer;"
   ```

   **Expected result:** three rows, both columns filled in each. A trigger for `insert` is enough for this lab; a real system also needs `update`.
3. **Contract,** only when no old version is running:

   ```bash
   docker exec pg psql -U postgres -c "drop trigger sync_email on customer; drop function sync_email; alter table customer drop column email;" -c "select * from customer;"
   ```

4. `docker stop pg`. **Which step can you not undo?** Only the last. That is why it comes in a later release.

## Lab 7.10 Hotfix path

**Situation:** version 1.4.0 is in production. `main` already contains unfinished work. A customer finds a serious bug.

1. Simulate it in an empty folder:

   ```bash
   mkdir -p ~/hotfix-lab && cd ~/hotfix-lab && git init -q -b main && echo "price=100" > app.txt && git add . && git commit -qm "Release 1.4.0" && git tag v1.4.0 && echo "new-feature=unfinished" >> feature.txt && git add . && git commit -qm "Work for 1.5"
   ```

2. Branch from **what is in production**, not from `main`:

   ```bash
   git switch -c hotfix/1.4.1 v1.4.0 && echo "price=90" > app.txt && git commit -qam "Fix wrong price" && git tag v1.4.1 && ls
   ```

   `feature.txt` is not there. The release contains only the fix.
3. Bring the fix to `main`, or the bug returns in 1.5:

   ```bash
   git switch main && git cherry-pick v1.4.1 && cat app.txt feature.txt && git log --oneline --all --graph
   ```

4. **A shorter path, not a path without control:**

   ```yaml
   # file: pipelines/hotfix.yml
   trigger:
     branches:
       include: [hotfix/*]

   pool:
     vmImage: ubuntu-latest

   variables:
     isHotfix: ${{ startsWith(variables['Build.SourceBranch'], 'refs/heads/hotfix/') }}

   stages:
     - stage: Test
       jobs:
         - job: Fast
           steps:
             - script: npm ci && npm test
               workingDirectory: node-api
         - job: Slow
           condition: and(succeeded(), ne(variables.isHotfix, 'True'))
           steps:
             - script: echo "Long regression tests"

     - stage: Production
       dependsOn: Test
       jobs:
         - deployment: Deploy
           environment: hotfix-production
           strategy:
             runOnce:
               deploy:
                 steps:
                   - script: echo "Deployed"
   ```

   `./scripts/create-environments.sh hotfix-production`. Give this environment an approval by the person on call.
5. **Write the runbook in five lines:** who decides, which branch, which tests stay, who approves, how the fix returns to `main`. Practise it once before you need it.

## Lab 7.11 Resiliency and rollback

| Technique | Try it |
| --- | --- |
| **Retry** a step | Add `retryCountOnTaskFailure: 3` to a step with `script: test $((RANDOM % 3)) -eq 0`. Run it several times |
| **Timeout** | `timeoutInMinutes: 1` with `script: sleep 120` |
| **Health check** | `templates/smoke-test.yml` from Lab 7.1 |
| **Automatic rollback** | `on: failure` in Lab 7.1 |
| **Redeploy the last good version** | Open an older successful run → *Production* → **Rerun stage**. The old package is deployed; nothing is built |
| **One deployment at a time** | *Exclusive lock* in Lab 6.8 |

**Rollback exercise.** Measure the time for each way back, from the decision until users are served again:

| Way | Your time |
| --- | --- |
| Turn off the feature flag | |
| Swap the slots back | |
| Rerun the stage of an older run | |
| `git revert`, pull request, full pipeline | |

A safe retry needs **idempotent** steps: run your deployment twice and check that the second run changes nothing.

## Lab 7.12 Java to AKS with ACR 💰

**Goal:** Maven build → image in ACR → Helm release in AKS, with no stored password.

1. Create the registry and a small cluster. Do this as owner, because it assigns the role `AcrPull` to the cluster:

   ```bash
   az deployment group create --name aks --resource-group rg-az401 --template-file infra/bicep/aks.bicep --parameters prefix=az401$RANDOM
   ```

   This takes 5 to 10 minutes. If the VM size is not allowed in your subscription, set `nodeSize`.
2. ```bash
   OUT=$(az deployment group show --name aks --resource-group rg-az401 --query properties.outputs -o json) && az pipelines variable-group create --name lab-aks --variables acrName=$(jq -r .acrName.value <<<$OUT) aksName=$(jq -r .aksName.value <<<$OUT)
   ```

3. `./scripts/create-environments.sh aks-staging aks-production` and add an approval to `aks-production`.
4. ```yaml
   # file: templates/helm-deploy.yml
   parameters:
     - name: environment
       type: string
     - name: namespace
       type: string
     - name: valuesFile
       type: string
       default: values.yaml

   jobs:
     - deployment: Deploy
       environment: ${{ parameters.environment }}
       pool:
         vmImage: ubuntu-latest
       strategy:
         runOnce:
           deploy:
             steps:
               - checkout: self
               - download: none
               - task: HelmDeploy@1
                 displayName: Install or upgrade
                 inputs:
                   connectionType: Azure Resource Manager
                   azureSubscription: sc-azure-labs
                   azureResourceGroup: rg-az401
                   kubernetesCluster: $(aksName)
                   command: upgrade
                   chartType: FilePath
                   chartPath: java-api/chart
                   releaseName: hello
                   valueFile: java-api/chart/${{ parameters.valuesFile }}
                   overrideValues: image.repository=$(acrName).azurecr.io/hello-api,image.tag=$(Build.BuildId)
                   install: true
                   waitForExecution: true
                   # Helm 3. With Helm 4 use --rollback-on-failure in place of --atomic.
                   arguments: --namespace ${{ parameters.namespace }} --create-namespace --atomic --timeout 5m
               - task: AzureCLI@3
                 displayName: Smoke test inside the cluster
                 inputs:
                   connectionType: azureRM
                   azureSubscription: sc-azure-labs
                   scriptType: bash
                   scriptLocation: inlineScript
                   inlineScript: |
                     set -euo pipefail
                     az aks get-credentials --resource-group rg-az401 --name $(aksName) --file "$(Agent.TempDirectory)/kube"
                     export KUBECONFIG="$(Agent.TempDirectory)/kube"
                     kubectl run "smoke-$(Build.BuildId)-$(System.JobAttempt)" --namespace ${{ parameters.namespace }} \
                       --image=curlimages/curl --restart=Never --rm -i --quiet --command -- \
                       curl -fsS --max-time 10 "http://hello/api/hello?name=AKS"
   ```

   ```yaml
   # file: pipelines/java-aks.yml
   trigger:
     branches:
       include: [main]
     paths:
       include: [java-api]

   variables:
     - group: lab-aks

   stages:
     - stage: Build
       jobs:
         - job: Image
           pool:
             vmImage: ubuntu-latest
           steps:
             - task: Maven@4
               displayName: Test and package
               inputs:
                 mavenPomFile: java-api/pom.xml
                 goals: verify
                 options: -B -Drevision=1.0.$(Build.BuildId)
                 publishJUnitResults: true
                 testResultsFiles: '**/surefire-reports/TEST-*.xml'
                 javaHomeOption: JDKVersion
                 jdkVersionOption: '1.17'
             - script: docker build -t $(acrName).azurecr.io/hello-api:$(Build.BuildId) java-api
               displayName: Build image
             - script: |
                 docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest \
                   image --severity CRITICAL --ignore-unfixed --exit-code 1 $(acrName).azurecr.io/hello-api:$(Build.BuildId)
               displayName: Scan before push
             - task: AzureCLI@3
               displayName: Push
               inputs:
                 connectionType: azureRM
                 azureSubscription: sc-azure-labs
                 scriptType: bash
                 scriptLocation: inlineScript
                 inlineScript: |
                   set -euo pipefail
                   az acr login --name $(acrName)
                   docker push $(acrName).azurecr.io/hello-api:$(Build.BuildId)

     - stage: Staging
       jobs:
         - template: ../templates/helm-deploy.yml
           parameters:
             environment: aks-staging
             namespace: staging

     - stage: Production
       condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
       jobs:
         - template: ../templates/helm-deploy.yml
           parameters:
             environment: aks-production
             namespace: production
             valuesFile: values-prod.yaml
   ```

5. **Expected result:** the smoke test prints the greeting. Look at the cluster from your computer, with a separate file:

   ```bash
   az aks get-credentials --resource-group rg-az401 --name <aks-name> --file ~/.kube/az401 && KUBECONFIG=~/.kube/az401 helm list --all-namespaces
   ```

6. **Follow the identities** and write down each one:

   | Connection | Identity |
   | --- | --- |
   | Pipeline → Azure | |
   | Pipeline → ACR (push) | |
   | AKS → ACR (pull) | |
   | Pipeline → AKS | |

   <details><summary>Answers</summary>1, 2 and 4: the application behind <code>sc-azure-labs</code>, with a federated token. 3: the kubelet's managed identity with the role AcrPull.</details>

7. **Bad release:** set `readinessProbe` to a wrong path in the chart. Helm waits, fails, and returns to the old release. Check with `helm history hello --namespace staging`.
8. **Canary without Helm:** `KubernetesManifest@1` has `strategy: canary` with `action: deploy`, then `promote` or `reject`. See the [theory](../theory/07-deployments-and-iac.md).
9. **Production hardening:** Microsoft Entra sign-in and Azure RBAC on the cluster, local accounts off. The tasks then need `kubelogin` (`KubeloginInstaller@0`) and a role such as *Azure Kubernetes Service RBAC Writer* on one namespace.
10. **Delete the cluster today.** See the end of this page.

## Lab 7.13 Database deployment 💰

**A. Build and read the package, free.** `database/` holds the **desired state** of the schema:

```bash
cd database && dotnet build -c Release && unzip -l bin/Release/Shop.Database.dacpac
```

Break a table name in `Scripts/PostDeploy.sql` or a data type in `Tables/Orders.sql`, and build again. SQL errors are found **before** any database is touched.

**B. Deploy to Azure SQL**

1. Find the identity of the service connection: Project settings → Service connections → `sc-azure-labs` → **Manage App registration**. Note its **name** and **Application (client) ID**.
2. Create a server without any SQL password, and a database with the free offer:

   ```bash
   SQL=sql-az401-$RANDOM && az sql server create --name $SQL --resource-group rg-az401 --location $LOCATION --enable-ad-only-auth --external-admin-principal-type Application --external-admin-name <app-name> --external-admin-sid <client-id>
   ```

   ```bash
   az sql db create --name shop --server $SQL --resource-group rg-az401 --edition GeneralPurpose --family Gen5 --capacity 2 --compute-model Serverless --use-free-limit --free-limit-exhaustion-behavior AutoPause
   ```

3. Allow connections from Azure services. Hosted agents are included, and so is every other Azure customer, so this is for a lab only:

   ```bash
   az sql server firewall-rule create --name azure-services --server $SQL --resource-group rg-az401 --start-ip-address 0.0.0.0 --end-ip-address 0.0.0.0
   ```

4. ```yaml
   # file: pipelines/database.yml
   trigger: none

   parameters:
     - name: server
       type: string
       displayName: Server name without domain

   stages:
     - stage: Build
       jobs:
         - job: Dacpac
           pool:
             vmImage: ubuntu-latest
           steps:
             - script: dotnet build database/Shop.Database.sqlproj -c Release -o $(Build.ArtifactStagingDirectory)
               displayName: Compile the schema
             - publish: $(Build.ArtifactStagingDirectory)
               artifact: database

     - stage: Deploy
       jobs:
         - deployment: Database
           environment: database
           pool:
             vmImage: windows-latest        # the SQL task needs Windows
           strategy:
             runOnce:
               deploy:
                 steps:
                   - task: SqlAzureDacpacDeployment@1
                     displayName: Show the planned changes
                     inputs:
                       azureSubscription: sc-azure-labs
                       AuthenticationType: servicePrincipal
                       ServerName: ${{ parameters.server }}.database.windows.net
                       DatabaseName: shop
                       deployType: DacpacTask
                       DeploymentAction: Script
                       DacpacFile: $(Pipeline.Workspace)/database/Shop.Database.dacpac
                   - task: SqlAzureDacpacDeployment@1
                     displayName: Publish
                     inputs:
                       azureSubscription: sc-azure-labs
                       AuthenticationType: servicePrincipal
                       ServerName: ${{ parameters.server }}.database.windows.net
                       DatabaseName: shop
                       deployType: DacpacTask
                       DeploymentAction: Publish
                       DacpacFile: $(Pipeline.Workspace)/database/Shop.Database.dacpac
                       AdditionalArguments: /p:BlockOnPossibleDataLoss=true
   ```

5. `./scripts/create-environments.sh database`, run it **twice**. The second run changes nothing.
6. **Protection against data loss:** delete the column `Email` from the table definition and run again. The deployment is **blocked**, because the table contains a row. This is why you *contract* in a separate, deliberate step.

## Lab 7.14 Scripts and binaries on a VM

A free variant without a VM: read the steps and do step 4.

1. Environments → **New environment** `lab-vm` → **Virtual machines** → *Linux* → copy the registration script and run it on a VM that belongs to you. The script contains a token that is valid for a short time; do not save it. Add the tag `web`.
2. The deployment job then runs **on the VM itself**:

   ```yaml
   # file: pipelines/vm.yml
   # needs-resource: environment lab-vm with a virtual machine
   trigger: none

   jobs:
     - deployment: Install
       environment:
         name: lab-vm
         resourceType: VirtualMachine
         tags: web
       strategy:
         rolling:
           maxParallel: 1
           preDeploy:
             steps:
               - script: echo "Take this server out of the load balancer"
           deploy:
             steps:
               - script: ./scripts/install.sh "$(Build.BuildNumber)"
           on:
             success:
               steps:
                 - script: echo "Put it back"
   ```

3. With several VMs, `maxParallel: 1` updates them one after the other.
4. **Write the script so that you can repeat it safely.** Versions lie side by side, and a link points to the active one:

   ```bash
   # file: scripts/install.sh
   #!/usr/bin/env bash
   # Install a version next to the old ones and switch a link. Safe to run again.
   set -euo pipefail
   version=${1:?version}
   root=${APP_ROOT:-$HOME/shop}

   mkdir -p "$root/releases/$version"
   echo "binary of $version" > "$root/releases/$version/app"
   ln -sfn "$root/releases/$version" "$root/current"
   echo "active: $(readlink "$root/current")"
   ```

   Try it: `bash scripts/install.sh 1.0 && bash scripts/install.sh 1.1 && bash scripts/install.sh 1.0`. The last call is a rollback in milliseconds.

**One command on a machine without an agent:** `az vm run-command invoke`. **Files over SSH:** the tasks `CopyFilesOverSSH@0` and `SSH@0` with an SSH service connection.

## Lab 7.15 Bicep pipeline 💰

```yaml
# file: pipelines/bicep.yml
trigger:
  branches:
    include: [main]
  paths:
    include: [infra/bicep]

variables:
  template: infra/bicep/webapp.bicep

stages:
  - stage: Check
    jobs:
      - job: WhatIf
        pool:
          vmImage: ubuntu-latest
        steps:
          - script: az bicep lint --file $(template)
            displayName: Lint
          - task: BicepDeploy@0
            displayName: Validate
            inputs:
              type: deployment
              operation: validate
              scope: resourceGroup
              azureResourceManagerConnection: sc-azure-labs
              resourceGroupName: rg-az401
              templateFile: $(template)
              parameters: '{"prefix": "az401", "environmentName": "dev"}'
          - task: BicepDeploy@0
            displayName: What would change?
            inputs:
              type: deployment
              operation: whatIf
              scope: resourceGroup
              azureResourceManagerConnection: sc-azure-labs
              resourceGroupName: rg-az401
              templateFile: $(template)
              parameters: '{"prefix": "az401", "environmentName": "dev"}'

  - stage: Deploy
    condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
    jobs:
      - deployment: Infrastructure
        environment: infrastructure
        pool:
          vmImage: ubuntu-latest
        strategy:
          runOnce:
            deploy:
              steps:
                - checkout: self
                - task: BicepDeploy@0
                  name: infra
                  inputs:
                    type: deployment
                    operation: create
                    scope: resourceGroup
                    name: webapp-dev
                    azureResourceManagerConnection: sc-azure-labs
                    resourceGroupName: rg-az401
                    templateFile: $(template)
                    parameters: '{"prefix": "az401", "environmentName": "dev"}'
```

1. If the task asks for a subscription ID, add `subscriptionId`.
2. `./scripts/create-environments.sh infrastructure`, add an approval, run it. **Read the what-if output before you approve.**
3. Run it again without a change. **Expected result:** what-if shows *no change* (or small differences that the service adds itself, called *noise*).
4. Change `skuName` for `dev` to `B2` in a branch. Read the what-if result in the pull request, then **do not** merge it.
5. **Deployment stacks** also delete what you remove from the template:

   ```bash
   az stack group create --name shop --resource-group rg-az401 --template-file infra/bicep/webapp.bicep --parameters prefix=stack environmentName=dev --action-on-unmanage deleteResources --deny-settings-mode denyDelete --yes
   ```

   Try to delete the web app in the portal: it is denied. Then delete the stack and its resources: `az stack group delete --name shop --resource-group rg-az401 --action-on-unmanage deleteResources --yes`

More examples: [bicep-examples/](../../bicep-examples).

## Lab 7.16 Terraform pipeline 💰

1. Create the storage for the state. Nobody else should be able to read it:

   ```bash
   ST=sttfstate$RANDOM && az storage account create --name $ST --resource-group rg-az401 --location $LOCATION --sku Standard_LRS --allow-blob-public-access false --allow-shared-key-access false --min-tls-version TLS1_2
   ```

   ```bash
   az storage container-rm create --name tfstate --storage-account $ST --resource-group rg-az401
   ```

2. Give the identity of `sc-azure-labs` the role **Storage Blob Data Contributor** on this account.
3. ```yaml
   # file: pipelines/terraform.yml
   trigger: none

   parameters:
     - name: stateAccount
       type: string

   variables:
     folder: $(System.DefaultWorkingDirectory)/infra/terraform

   stages:
     - stage: Plan
       jobs:
         - job: Plan
           pool:
             vmImage: ubuntu-latest
           steps:
             - task: TerraformInstaller@1
               inputs:
                 terraformVersion: latest
             - script: terraform fmt -check -recursive
               workingDirectory: $(folder)
               displayName: Format
             - task: TerraformTask@5
               displayName: Init
               inputs:
                 provider: azurerm
                 command: init
                 workingDirectory: $(folder)
                 backendServiceArm: sc-azure-labs
                 backendAzureRmResourceGroupName: rg-az401
                 backendAzureRmStorageAccountName: ${{ parameters.stateAccount }}
                 backendAzureRmContainerName: tfstate
                 backendAzureRmKey: shop-dev.tfstate
                 backendAzureRmUseEntraIdForAuthentication: true
             - task: TerraformTask@5
               displayName: Validate
               inputs:
                 provider: azurerm
                 command: validate
                 workingDirectory: $(folder)
             - task: TerraformTask@5
               displayName: Plan
               inputs:
                 provider: azurerm
                 command: plan
                 workingDirectory: $(folder)
                 commandOptions: -input=false -var prefix=shop -out=tfplan
                 environmentServiceNameAzureRM: sc-azure-labs
             - publish: $(folder)
               artifact: terraform

     - stage: Apply
       condition: and(succeeded(), eq(variables['Build.SourceBranch'], 'refs/heads/main'))
       jobs:
         - deployment: Apply
           environment: infrastructure
           pool:
             vmImage: ubuntu-latest
           strategy:
             runOnce:
               deploy:
                 steps:
                   - task: TerraformInstaller@1
                     inputs:
                       terraformVersion: latest
                   # File permissions are lost in an artifact, so initialize again.
                   - task: TerraformTask@5
                     displayName: Init
                     inputs:
                       provider: azurerm
                       command: init
                       workingDirectory: $(Pipeline.Workspace)/terraform
                       backendServiceArm: sc-azure-labs
                       backendAzureRmResourceGroupName: rg-az401
                       backendAzureRmStorageAccountName: ${{ parameters.stateAccount }}
                       backendAzureRmContainerName: tfstate
                       backendAzureRmKey: shop-dev.tfstate
                       backendAzureRmUseEntraIdForAuthentication: true
                   - task: TerraformTask@5
                     displayName: Apply the plan that was approved
                     inputs:
                       provider: azurerm
                       command: apply
                       workingDirectory: $(Pipeline.Workspace)/terraform
                       commandOptions: -input=false tfplan
                       environmentServiceNameAzureRM: sc-azure-labs
   ```

4. Read the plan, approve, and check the new storage account. For a real project use a fixed version of Terraform, not `latest`, and commit `.terraform.lock.hcl`.
5. **Why `tfplan`?** Without the file, *apply* calculates again and could do something that nobody approved.
6. **The plan and the state can contain secrets.** Limit access to the artifact and the storage account.
7. **Lock:** start two runs at once. The second one waits or fails with *state blob is already locked*.

## Lab 7.17 Configuration management and drift 💰

**A. Drift.** Somebody changes a setting by hand in the portal. Do it: change the *minimum TLS version* or a tag of the storage account from Lab 7.16.

```yaml
# file: pipelines/drift.yml
trigger: none

schedules:
  - cron: '0 3 * * *'
    displayName: Every night
    branches:
      include: [main]
    always: true          # also when the code did not change

parameters:
  - name: stateAccount
    type: string
    default: replace-me

pool:
  vmImage: ubuntu-latest

steps:
  - task: TerraformInstaller@1
    inputs:
      terraformVersion: latest
  - task: AzureCLI@3
    displayName: Compare Azure with the code
    inputs:
      connectionType: azureRM
      azureSubscription: sc-azure-labs
      addSpnToEnvironment: true
      scriptType: bash
      scriptLocation: inlineScript
      workingDirectory: infra/terraform
      inlineScript: |
        set -uo pipefail
        export ARM_USE_OIDC=true ARM_CLIENT_ID="$servicePrincipalId" ARM_TENANT_ID="$tenantId" ARM_OIDC_TOKEN="$idToken"
        ARM_SUBSCRIPTION_ID=$(az account show --query id -o tsv); export ARM_SUBSCRIPTION_ID
        terraform init -input=false \
          -backend-config=resource_group_name=rg-az401 \
          -backend-config=storage_account_name=${{ parameters.stateAccount }} \
          -backend-config=container_name=tfstate \
          -backend-config=key=shop-dev.tfstate \
          -backend-config=use_azuread_auth=true || exit 1
        terraform plan -input=false -lock=false -var prefix=shop -detailed-exitcode
        case $? in
          0) echo "No drift" ;;
          2) echo "##vso[task.logissue type=error]Drift found. Read the plan above."; exit 1 ;;
          *) exit 1 ;;
        esac
```

**Expected result:** the run fails and the plan shows the manual change. Decide: change the code, or apply the code again.

**B. Application settings as code.** Save and import into the store from Lab 7.5:

```json
{ "Shop": { "PageSize": "20", "SupportEmail": "help@example.com" } }
```

Save it as `config/dev.json`, then:

```yaml
# file: pipelines/config.yml
trigger: none

parameters:
  - name: endpoint
    type: string
    displayName: https://<store>.azconfig.io

pool:
  vmImage: ubuntu-latest

steps:
  - task: AzureAppConfigurationImport@10
    displayName: Check only
    inputs:
      azureSubscription: sc-azure-labs
      AppConfigurationEndpoint: ${{ parameters.endpoint }}
      ConfigurationFile: config/dev.json
      FileFormat: Json
      Separator: ':'
      Label: dev
      DryRun: true
  - task: AzureAppConfigurationImport@10
    displayName: Import
    inputs:
      azureSubscription: sc-azure-labs
      AppConfigurationEndpoint: ${{ parameters.endpoint }}
      ConfigurationFile: config/dev.json
      FileFormat: Json
      Separator: ':'
      Label: dev
```

**C. Which tool for which layer?**

| Layer | Tool |
| --- | --- |
| Cloud resources | Bicep, Terraform |
| Settings inside a VM | Azure Machine Configuration, Ansible |
| Application settings | App Configuration, slot settings |
| Secrets | Key Vault ([Lab 10.5](10-security-and-compliance.md)) |
| Company rules for all resources | Azure Policy |

**D. Conflict between two owners.** `webapp.bicep` defines all app settings. The release of Lab 7.1 adds `APP_VERSION`. Deploy the Bicep file again: `APP_VERSION` is gone. Discuss who should own app settings, and write one rule for your team.

## Lab 7.18 Classic release pipeline

You may meet these in older projects.

1. If *Pipelines → Releases* is missing, check **Project settings → Pipelines → Settings → Disable creation of classic release pipelines**.
2. **New pipeline → Empty job.** Artifact: the build `lab-web-release` or `java-ci`. Turn on the **continuous deployment trigger** (lightning icon).
3. Stage *Test* with one command-line task, then clone it as *Production*.
4. *Production* → **Pre-deployment conditions**: approver, and a **gate** *Query work items* with your query from Lab 7.4. Delay 0 minutes, evaluate again after 5 minutes.
5. Create a release and look at the gate results.
6. **Translate to YAML:**

   | Classic | YAML |
   | --- | --- |
   | Artifact and its trigger | `resources.pipelines` with `trigger` |
   | Stage | `stage` with a `deployment` job |
   | Pre-deployment approval | Approval on the environment |
   | Gate | Check on the environment |
   | Task group | Template |
   | Deployment group | Environment with VM resources |

## Clean up

This deletes the resource group and everything in it, and cannot be undone. Look at the list first:

```bash
az resource list --resource-group rg-az401 --query "[].{name:name, type:type}" -o table
```

```bash
az group delete --name rg-az401 --yes --no-wait
```

To keep the service connection working, delete only the expensive resources: AKS, the App Service plans, and the SQL server.
