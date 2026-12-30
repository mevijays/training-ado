# Module 8 labs: Azure Artifacts and GitHub Packages

**Theory:** [Module 8](../theory/08-package-management.md) · **Before you start:** [Lab 0](00-setup.md)

| Lab | Topic |
| --- | --- |
| 8.1 | Feed and permissions |
| 8.2 | npm: publish and consume |
| 8.3 | NuGet |
| 8.4 | Maven |
| 8.5 | Python |
| 8.6 | Universal Packages |
| 8.7 | Views and promotion |
| 8.8 | Upstream sources and dependency confusion |
| 8.9 | Versioning with SemVer and CalVer |
| 8.10 | Retention and clean up |
| 8.11 | Artifacts and packages in a release pipeline |
| 8.12 | GitHub Packages |
| 8.13 | Design exercise |

The sample packages are in [`code/packages`](code/packages). Azure Artifacts has 2 GB of free storage per organization.

## Lab 8.1 Feed and permissions

1. **Artifacts → Create feed**: name `az401-feed`, visibility *Members of your organization*, **include packages from common public sources: on**, scope **Project**.
2. Check it:

   ```bash
   az devops invoke --org https://dev.azure.com/$ADO_ORG --area packaging --resource feeds --route-parameters project=$ADO_PROJECT --api-version 7.1-preview --query "value[].{name:name, upstreams:upstreamSources[].name}" -o json
   ```

3. **Feed settings → Permissions.** Find the build identity *`<project>` Build Service (`<org>`)*. It has the role **Feed and Upstream Reader (Collaborator)**, so it can install but not publish.
4. Give it **Feed Publisher (Contributor)**. Without this, the next labs fail with *403*.
5. Who may do what?

   | Role | Install | Save from upstream | Publish, promote | Change the feed |
   | --- | --- | --- | --- | --- |
   | Reader | Yes | No | No | No |
   | Feed and Upstream Reader | Yes | Yes | No | No |
   | Feed Publisher | Yes | Yes | Yes | No |
   | Feed Owner | Yes | Yes | Yes | Yes |

## Lab 8.2 npm: publish and consume

1. ```yaml
   # file: pipelines/npm-package.yml
   trigger:
     paths:
       include: [packages/npm-price-rules]

   pool:
     vmImage: ubuntu-latest

   variables:
     folder: packages/npm-price-rules
     registry: https://pkgs.dev.azure.com/mevijays/az401-labs/_packaging/az401-feed/npm/registry/

   steps:
     - task: UseNode@1
       inputs:
         version: '24.x'
     - script: npm test
       workingDirectory: $(folder)
       displayName: Test
     - script: |
         npm version 1.0.0-ci.$(Build.BuildId) --no-git-tag-version
         echo "registry=$(registry)" > .npmrc
       workingDirectory: $(folder)
       displayName: Set version and registry
     - task: npmAuthenticate@0
       inputs:
         workingFile: $(folder)/.npmrc
     - script: npm publish --tag ci
       workingDirectory: $(folder)
       displayName: Publish
   ```

   Replace the organization and project in `registry`. **No token appears in the file:** `npmAuthenticate` adds a short-lived one during the job.
2. **Expected result:** `@contoso/price-rules` is in the feed.
3. **Immutable versions.** Change the version line to the fixed value `1.0.0` and run twice. The second run fails with *409 Conflict* or *403*. Restore the line.
4. **Consume it on your computer:**
   - In a new folder run `npm init -y` and create `.npmrc` with the scope only. All other packages still come from the public registry:

     ```text
     @contoso:registry=https://pkgs.dev.azure.com/<org>/<project>/_packaging/az401-feed/npm/registry/
     ```

   - Sign in. Windows: `npx vsts-npm-auth -config .npmrc`. macOS and Linux: follow **Connect to feed → npm → Other**. It uses a token with the scope *Packaging (Read)* in your **user** file `~/.npmrc`, never in the project file.
   - `npm install @contoso/price-rules@ci && node -e "console.log(require('@contoso/price-rules').discount(100, 10))"` prints `90`.

## Lab 8.3 NuGet

```yaml
# file: pipelines/nuget-package.yml
trigger:
  paths:
    include: [packages/nuget-pricing]

pool:
  vmImage: ubuntu-latest

steps:
  - task: UseDotNet@2
    inputs:
      packageType: sdk
      version: 10.x
  - task: NuGetAuthenticate@1
  - script: dotnet pack packages/nuget-pricing -c Release -p:PackageVersion=1.0.0-ci.$(Build.BuildId) -o out
    displayName: Pack
  - script: >-
      dotnet nuget push "out/*.nupkg" --skip-duplicate --api-key any
      --source https://pkgs.dev.azure.com/mevijays/az401-labs/_packaging/az401-feed/nuget/v3/index.json
    displayName: Push
```

1. `--api-key any` is required by the client, but not used. `NuGetAuthenticate` gives the real identity.
2. `--skip-duplicate` makes the step safe to run again. When would it hide a mistake?
3. **Consume:** use the `nuget.config` from [Lab 5.6](05-build-tools.md) with the URL of the feed, and `dotnet restore --interactive`.

## Lab 8.4 Maven

```yaml
# file: pipelines/maven-package.yml
trigger:
  paths:
    include: [packages/maven-text]

pool:
  vmImage: ubuntu-latest

steps:
  - task: MavenAuthenticate@0
    inputs:
      artifactsFeeds: az401-feed
  - script: >-
      mvn -B deploy
      -Drevision=1.0.$(Build.BuildId)
      -Dfeed.url=https://pkgs.dev.azure.com/mevijays/az401-labs/_packaging/az401-feed/maven/v1
    workingDirectory: packages/maven-text
    displayName: Build and publish
```

1. `MavenAuthenticate` writes `~/.m2/settings.xml` on the agent with a server entry whose **id is the feed name**. The `<id>` in `pom.xml` must be the same, or you get *401 Unauthorized*. Try a wrong id.
2. **Consume.** Add to the `pom.xml` of `java-api`:

   ```xml
   <repositories>
     <repository>
       <id>az401-feed</id>
       <url>https://pkgs.dev.azure.com/ORG/PROJECT/_packaging/az401-feed/maven/v1</url>
     </repository>
   </repositories>
   ```

   and the dependency `com.contoso:text-lib`. In the pipeline, put `MavenAuthenticate@0` before the build.
3. **SNAPSHOT:** publish `-Drevision=1.1.0-SNAPSHOT` twice. This works, because a snapshot is a moving version. Do not release with snapshot dependencies.
4. **Why the flatten plugin?** Remove it, publish, and look at the `pom` in the feed. The version is the text `${revision}`, which other projects cannot read.

## Lab 8.5 Python

```yaml
# file: pipelines/python-package.yml
trigger:
  paths:
    include: [packages/python-text]

pool:
  vmImage: ubuntu-latest

variables:
  folder: packages/python-text

steps:
  - task: UsePythonVersion@0
    inputs:
      versionSpec: '3.13'
  - task: PipAuthenticate@1
    displayName: Install from the feed
    inputs:
      artifactFeeds: az401-labs/az401-feed
  - script: |
      set -e
      echo "1.0.$(Build.BuildId)" > VERSION
      python -m pip install build twine
      PYTHONPATH=src python -m unittest discover tests
      python -m build
    workingDirectory: $(folder)
    displayName: Test and build
  - task: TwineAuthenticate@1
    inputs:
      artifactFeed: az401-labs/az401-feed
  - script: python -m twine upload -r az401-feed --config-file $(PYPIRC_PATH) $(folder)/dist/*
    displayName: Upload
```

1. After the run, look at the feed. `build` and `twine` are there too, with the source *PyPI*. The **upstream** saved them.
2. Python has its own version format: a pre-release is `1.0.0rc1` or `1.0.0b1`, not `1.0.0-rc.1`.

## Lab 8.6 Universal Packages

For files that belong to no package manager: models, tools, test data.

```yaml
# file: pipelines/universal-package.yml
trigger: none

pool:
  vmImage: ubuntu-latest

steps:
  - script: mkdir data && head -c 1048576 /dev/urandom > data/model.bin
    displayName: Create a 1 MB file
  - task: UniversalPackages@1
    displayName: Publish
    inputs:
      command: publish
      feed: az401-labs/az401-feed
      packageName: demo-model
      packageVersion: 1.0.$(Build.BuildId)
      directory: data
      packageDescription: Model for the lab
  - task: UniversalPackages@1
    displayName: Download
    inputs:
      command: download
      feed: az401-labs/az401-feed
      packageName: demo-model
      packageVersion: '*'
      directory: $(Agent.TempDirectory)/model
  - script: cmp data/model.bin "$(Agent.TempDirectory)/model/model.bin" && echo identical
```

On your computer:

```bash
az artifacts universal download --organization https://dev.azure.com/$ADO_ORG --project $ADO_PROJECT --scope project --feed az401-feed --name demo-model --version '*' --path ./model
```

## Lab 8.7 Views and promotion

1. Feed → select `@contoso/price-rules` → **Promote** → `@Prerelease`, later `@Release`.
2. The address of a view contains its name: `…/_packaging/az401-feed@Release/npm/registry/`. Consumers of this address see only released versions.
3. **Promote in a pipeline** after tests or an approval. The build is not repeated:

   ```yaml
   # file: pipelines/promote.yml
   trigger: none

   parameters:
     - name: version
       type: string
     - name: view
       type: string
       default: Prerelease
       values: [Prerelease, Release]

   pool:
     vmImage: ubuntu-latest

   steps:
     - checkout: none
     - script: |
         curl -sS --fail-with-body -X PATCH \
           "https://pkgs.dev.azure.com/${ORG}/$(System.TeamProject)/_apis/packaging/feeds/az401-feed/npm/@contoso/price-rules/versions/${VERSION}?api-version=7.1-preview.1" \
           -H "Authorization: Bearer $SYSTEM_ACCESSTOKEN" \
           -H "Content-Type: application/json" \
           -d "{\"views\": {\"op\": \"add\", \"path\": \"/views/-\", \"value\": \"${VIEW}\"}}"
       displayName: Promote to ${{ parameters.view }}
       env:
         ORG: mevijays
         VERSION: ${{ parameters.version }}
         VIEW: ${{ parameters.view }}
         SYSTEM_ACCESSTOKEN: $(System.AccessToken)
   ```

4. **Facts to test:** try to remove a version from a view (not possible: there is no demotion); try to publish to `az401-feed@Release` (refused: you publish to the feed, then promote).

## Lab 8.8 Upstream sources and dependency confusion

1. Feed settings → **Upstream sources**: npmjs, NuGet Gallery, PyPI, Maven Central.
2. In a new folder with an `.npmrc` that uses **only the feed** (`registry=…/az401-feed/npm/registry/`), run `npm install left-pad`. It appears in the feed with the source *npmjs*. If npmjs is offline tomorrow, your build still works.
3. **Attack scenario.** An attacker publishes `price-rules` version 99.0.0 on npmjs. A build that searches both places takes the highest number. This is *dependency confusion*. Your protection:

   | Protection | Where you see it |
   | --- | --- |
   | One source only: the feed | `.npmrc` with `registry=` |
   | A scope such as `@contoso` that you own on npmjs | Package name |
   | Versions from the feed hide public versions of the same package | Package → **Allow externally sourced versions** is off |
   | Lock file and `npm ci` | [Lab 5.5](05-build-tools.md) |

4. Look at the switch **Allow externally sourced versions** on your package. When would you need to turn it on?
5. **Upstream to another team:** create `team-feed` and add `az401-feed@Release` as an upstream. The team sees released versions only.

## Lab 8.9 Versioning with SemVer and CalVer

**A. Choose the number**

| Change to a library, current version 2.4.1 | Next version |
| --- | --- |
| Correct a wrong result | |
| Add an optional parameter | |
| Rename a public function | |
| First test version of the next major release | |

<details><summary>Answers</summary>2.4.2; 2.5.0; 3.0.0; 3.0.0-beta.1</details>

**B. Which versions does the range accept?**

```bash
npx --yes semver@7 -r "^1.2.3" 1.2.2 1.2.4 1.9.0 2.0.0 1.3.0-beta.1
```

```bash
npx --yes semver@7 -r "~1.2.3" 1.2.4 1.3.0
```

**Expected result:** `^` accepts 1.2.4 and 1.9.0; `~` only 1.2.4. A pre-release is not accepted by a normal range.

**C. Calculate it from the commits.** [`next-version.sh`](code/scripts/next-version.sh) reads tags and Conventional Commits:

```yaml
# file: pipelines/version.yml
trigger:
  branches:
    include: [main, feature/*]

pool:
  vmImage: ubuntu-latest

steps:
  - checkout: self
    fetchDepth: 0        # all history and tags
    fetchTags: true
  - script: |
      set -e
      if [ "$(Build.SourceBranch)" = "refs/heads/main" ]; then
        version=$(./scripts/next-version.sh)
      else
        version=$(./scripts/next-version.sh "beta.$(Build.BuildId)")
      fi
      echo "##vso[build.updatebuildnumber]$version"
    displayName: SemVer as run number
```

Commit `fix: …`, `feat: …`, and `feat!: …` one after the other and look at the run names. Tools such as GitVersion or release-please do the same with more options.

**D. CalVer** needs no decision:

```yaml
# file: pipelines/calver.yml
name: $(Date:yyyy.M.d)$(Rev:.r)

trigger: none

pool:
  vmImage: ubuntu-latest

steps:
  - checkout: none
  - script: echo "Version $(Build.BuildNumber)"
```

`2026.12.30.1` has four parts and is not valid for npm. For npm use three: `yyyy.Mdd.r`, for example `2026.1230.1`, without zeros at the start of a part.

**E. Which one?** A public library: SemVer, because users must see breaking changes. A web application with releases every day: CalVer or the build number.

## Lab 8.10 Retention and clean up

1. Feed settings → **Retention policies**: maximum **10** versions per package, and keep packages downloaded in the last **30** days.
2. Promote one version to `@Release`. **Promoted versions are not deleted.** This is the reason to promote everything that is in production.
3. Delete a version by hand. It goes to the **Recycle Bin** of the feed for 30 days. Restore it. A deleted version number can never be used again.
4. **Unlist or deprecate** instead of deleting when others may still use the version.
5. For runs and pipeline artifacts see [Lab 6.19](06-ci-pipelines-and-testing.md#lab-619-retention).

## Lab 8.11 Artifacts and packages in a release pipeline

```yaml
# file: pipelines/consume.yml
trigger: none

resources:
  pipelines:
    - pipeline: build
      source: lab-first
      branch: main
      trigger:
        branches:
          include: [main]

pool:
  vmImage: ubuntu-latest

stages:
  - stage: Test
    jobs:
      - job: Read
        steps:
          - checkout: none
          - download: build
          - script: |
              echo "Built by $(resources.pipeline.build.runName) from commit $(resources.pipeline.build.sourceCommit)"
              find "$(Pipeline.Workspace)/build" -type f | head
            displayName: What did I get?

  - stage: Production
    jobs:
      - deployment: Deploy
        environment: consume-production
        strategy:
          runOnce:
            deploy:
              steps:
                # A deployment job downloads artifacts of the current run by itself.
                # From another pipeline it needs this line.
                - download: build
                - script: echo "Deploy $(resources.pipeline.build.runName)"
```

1. `./scripts/create-environments.sh consume-production`. Set `source` to a pipeline that publishes an artifact, for example `java-ci`.
2. **Run pipeline → Resources**: choose an **older** build. This is a rollback without a new build.
3. **Pipeline artifact or package?**

   | Question | Pipeline artifact | Package |
   | --- | --- | --- |
   | Belongs to | one run | a version |
   | Lifetime | with the run | until retention of the feed |
   | Used by | the same product | many products |

## Lab 8.12 GitHub Packages

Copy `packages/npm-price-rules` and `node-api` to your `az401-gh` repository. In GitHub Packages the npm scope must be **your account name**, so the workflow sets it:

```yaml
# file: .github/workflows/packages.yml
name: packages

on:
  push:
    tags: ['v*']
  workflow_dispatch:

permissions:
  contents: read

jobs:
  npm:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    defaults:
      run:
        working-directory: packages/npm-price-rules
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          registry-url: https://npm.pkg.github.com
      - name: Set name and version
        env:
          OWNER: ${{ github.repository_owner }}
          REPO: ${{ github.repository }}
        run: |
          npm pkg set name="@${OWNER,,}/price-rules" repository.url="git+https://github.com/${REPO}.git"
          npm version "1.0.${GITHUB_RUN_NUMBER}" --no-git-tag-version
      - run: npm publish
        env:
          NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}

  container:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    steps:
      - uses: actions/checkout@v7
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - id: meta
        uses: docker/metadata-action@v6
        with:
          images: ghcr.io/${{ github.repository_owner }}/node-api
          tags: |
            type=semver,pattern={{version}}
            type=sha
      - uses: docker/build-push-action@v7
        with:
          context: node-api
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
```

1. `git tag v1.0.0 && git push origin v1.0.0`. Find both packages on your profile or in the repository under **Packages**.
2. **Package settings → Manage Actions access:** give a second repository read access.
3. Run the container: `docker run --rm -p 8080:8080 ghcr.io/<owner>/node-api:1.0.0`. A private package needs `docker login ghcr.io` first.
4. **Compare with Azure Artifacts:** which one has views and upstream sources? Which one has a container registry? (Azure Artifacts; GitHub Packages.)

## Lab 8.13 Design exercise

A company has 12 teams, code in Azure Repos and GitHub, .NET and React, and one shared UI library.

1. How many feeds do you create, and with which scope?
2. Which upstream sources, and who may add a public package?
3. Which version scheme for the UI library? For the web shop?
4. How does a version reach `@Release`?
5. What is deleted, and when?

<details><summary>One possible design</summary>One organization feed for shared libraries, project feeds only where access must differ. Upstreams are on and developers are <em>Collaborators</em>; builds use the feed as the only source. SemVer for the library, CalVer for the shop. The pipeline promotes after tests in two applications and an approval by the owner of the library. Keep 20 versions; released versions stay.</details>

## Clean up

Delete the feed in **Feed settings → Delete feed**. It stays in the recycle bin for 30 days and the name is reserved until then. In GitHub: package → *Package settings → Delete this package*.
