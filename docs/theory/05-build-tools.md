# Module 5 theory: Software development and build tools

**Exam area:** Design and implement build and release pipelines (35–40%)
**Practice this:** [Module 5 labs](../labs/05-build-tools.md)

## 1. What a build tool does

A build tool turns source code into something you can run or share. It resolves dependencies, compiles, tests, and packages, always in the same order.

A good build is **repeatable** (same input, same output), **isolated** (does not depend on one laptop), **fast**, and **run by one command**. If the build works only in the IDE, it is not ready for CI.

| Ecosystem | Tool | Project file | Lock file | Output |
| --- | --- | --- | --- | --- |
| Java | Maven | `pom.xml` | – (pin versions) | `.jar`, `.war` |
| Java/Kotlin | Gradle | `build.gradle(.kts)` | `gradle.lockfile` | `.jar`, `.war` |
| Node.js | npm | `package.json` | `package-lock.json` | `dist/`, `.tgz` |
| .NET | dotnet CLI | `.csproj` | `packages.lock.json` | `.dll`, `.nupkg` |
| Python | pip, build | `pyproject.toml` | requirements with hashes | `.whl` |
| Containers | Docker / BuildKit | `Dockerfile` | image digest | OCI image |

## 2. Java with Maven

### Lifecycle

Running a phase runs every phase before it:

`validate → compile → test → package → verify → install → deploy`

| Command | Result |
| --- | --- |
| `mvn clean` | Deletes `target/` |
| `mvn package` | Creates the jar in `target/` |
| `mvn verify` | Also runs integration tests and quality checks. Best choice for CI |
| `mvn install` | Copies to the local repository `~/.m2` |
| `mvn deploy` | Uploads to a remote repository |

Use `-B` (batch mode) in pipelines for clean logs. **Surefire** runs unit tests (`*Test`); **Failsafe** runs integration tests (`*IT`).

### Understanding `pom.xml`

| Element | Purpose |
| --- | --- |
| `groupId:artifactId:version` | The coordinates that identify the artifact |
| `packaging` | `jar`, `war`, `pom` |
| `parent` | Inherited configuration, for example Spring Boot |
| `properties` | Reusable values such as the Java version |
| `dependencies` | Libraries, with a **scope** |
| `build/plugins` | Extra behaviour: tests, coverage, packaging |
| `distributionManagement` | Where `mvn deploy` uploads |

| Scope | Compile | Test | Packaged |
| --- | --- | --- | --- |
| `compile` (default) | Yes | Yes | Yes |
| `provided` | Yes | Yes | No |
| `runtime` | No | Yes | Yes |
| `test` | No | Yes | No |

**SNAPSHOT vs release:** `1.2.0-SNAPSHOT` can change; `1.2.0` must never change. Never release something that depends on a SNAPSHOT.

### Understanding `settings.xml`

`pom.xml` describes the **project** and is committed. `settings.xml` describes the **machine or user** and holds servers, credentials, mirrors and proxies. It is **not** committed.

The `<server><id>` in `settings.xml` must equal the `<repository><id>` in `pom.xml`. A mismatch gives **401 Unauthorized**. In Azure Pipelines the `MavenAuthenticate@0` task writes the credentials for you.

## 3. Gradle

| | Maven | Gradle |
| --- | --- | --- |
| Style | Declarative XML, fixed lifecycle | Groovy or Kotlin code, graph of tasks |
| Speed | Good | Faster with incremental build and build cache |
| Flexibility | Through plugins | Very high |
| Learning curve | Lower | Higher |
| Typical use | Enterprise Java | Android, large multi-project builds |

Always commit and use the **wrapper** (`./gradlew`). It pins the Gradle version so every machine and agent uses the same one.

## 4. Artifact repositories

An artifact repository stores **built** packages. A Git repository stores **source**. Do not commit binaries to Git.

Why use one: a single trusted source, immutable versions, access control, a cache of public packages (builds work even if the public registry is down), and scanning.

| Product | Notes |
| --- | --- |
| Azure Artifacts | Feeds for Maven, npm, NuGet, Python, Cargo and Universal Packages |
| GitHub Packages | Registry per user or organization, includes containers |
| JFrog Artifactory, Sonatype Nexus | Third-party, many formats, self-hosted option |

**Build once, deploy many:** build the artifact a single time and promote the *same* file through test, staging and production. Rebuilding for each environment means production runs something you did not test.

## 5. Node.js and npm for front-end applications

| Command | Use |
| --- | --- |
| `npm install` | For developers. May update the lock file |
| `npm ci` | **For pipelines.** Installs exactly what the lock file says, fails if it does not match |
| `npm test` | Runs the `test` script |
| `npm run build` | Runs the `build` script, for example Vite, output in `dist/` |
| `npm audit` | Reports known vulnerabilities |

- `dependencies` are needed at run time; `devDependencies` only to build and test.
- `^1.4.2` accepts `<2.0.0`; `~1.4.2` accepts `<1.5.0`; `1.4.2` is exact.
- A React build produces **static files**. Values such as the API URL are fixed at build time, unless the app loads them at run time. To keep "build once", load configuration at run time (for example `/config.json`).

## 6. NuGet and .NET packages

| Command | Use |
| --- | --- |
| `dotnet restore` | Download packages |
| `dotnet build -c Release --no-restore` | Compile |
| `dotnet test --no-build -c Release` | Test |
| `dotnet publish -c Release` | Create a deployable folder |
| `dotnet pack -c Release` | Create a `.nupkg` library |
| `dotnet nuget push` | Upload a package |

`publish` is for **applications**; `pack` is for **libraries**.

`nuget.config` lists the sources. With more than one source, use **package source mapping** to say which packages come from which source. This prevents *dependency confusion*, where an attacker publishes a public package with your private package's name.

## 7. Containers and the Dockerfile

A container packages the app with its runtime and libraries, so it runs the same everywhere. An **image** is the template; a **container** is a running instance.

| Instruction | Meaning |
| --- | --- |
| `FROM` | Base image |
| `WORKDIR` | Working folder |
| `COPY` | Copy files from the build context |
| `RUN` | Run a command **while building** |
| `ENV` / `ARG` | Run-time / build-time variable |
| `EXPOSE` | Documents a port; does not publish it |
| `USER` | User that runs the process |
| `HEALTHCHECK` | How to test health (Kubernetes ignores it and uses probes) |
| `ENTRYPOINT` / `CMD` | What runs, and default arguments |

### Layers and cache

Each instruction creates a layer. When a layer changes, all layers after it are rebuilt. So put what changes rarely first: copy the dependency file, install, **then** copy the source.

### Multi-stage build

```dockerfile
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /src/target/*.jar app.jar
USER 10001
ENTRYPOINT ["java", "-jar", "app.jar"]
```

The final image has no compiler and no source, so it is smaller and has less to attack.

### Image checklist

- Small, supported base image, pinned to a version (or a digest for strict repeatability).
- `.dockerignore` excludes `.git`, `node_modules`, `target` and secrets.
- Runs as a non-root user.
- **No secrets** in `ENV`, `ARG` or `COPY`. They stay in the layers. Use BuildKit secrets (`RUN --mount=type=secret`).
- One main process per container, logs to stdout.
- Scanned before it is pushed.

## 8. Container registries

| | Azure Container Registry (ACR) | Docker Hub | Harbor | GitHub Container Registry |
| --- | --- | --- | --- | --- |
| Hosting | Azure, managed | Docker, SaaS | Self-hosted, open source (CNCF) | GitHub, SaaS |
| Sign-in | Entra ID, managed identity | Account, token | Local, LDAP, OIDC | GitHub token |
| Strengths | AKS integration, geo-replication, private link, ACR Tasks | Largest public catalog | Full control, scanning, replication, on-premises | Close to source and Actions |
| Watch out | Cost by tier | Pull rate limits | You operate it | Tied to GitHub |

ACR tiers: **Basic** (learning), **Standard** (most production), **Premium** (geo-replication, private endpoints, higher limits).

Give identities only what they need: `AcrPull` for AKS and App Service, `AcrPush` for the pipeline. Registries set to *RBAC with ABAC repository permissions* use `Container Registry Repository Reader` and `Writer` instead. Leave the ACR **admin user** disabled.

### Tagging

- Tag with something unique: build ID, commit SHA or SemVer.
- **Do not deploy `latest`.** You cannot tell what is running and cannot roll back reliably.
- For complete certainty, deploy by digest: `image@sha256:…`.

## 9. Exam cues

- "Repeatable npm install in CI" → `npm ci`.
- "401 from the Maven feed" → server `id` mismatch or missing `MavenAuthenticate`.
- "Reduce image size and attack surface" → multi-stage build with a minimal base.
- "Build images without a Docker host" → **ACR Tasks** (`az acr build`).
- "AKS pulls from ACR without secrets" → `AcrPull` for the kubelet managed identity (`az aks update --attach-acr`).
- "On-premises registry with scanning" → Harbor.

## 10. Check yourself

1. Which Maven phase is best for CI, and why?
2. Why copy `package.json` before the source in a Dockerfile?
3. What is the difference between `dotnet publish` and `dotnet pack`?
4. Why should each environment not have its own build?

<details><summary>Answers</summary>

1. `verify`: it includes packaging, integration tests and quality checks, without installing or uploading.
2. Dependencies change less than source, so the install layer stays cached.
3. `publish` prepares an application to run; `pack` creates a NuGet library.
4. You would deploy something different from what you tested.
</details>

## Sources

- [Maven lifecycle](https://maven.apache.org/guides/introduction/introduction-to-the-lifecycle.html)
- [npm ci](https://docs.npmjs.com/cli/commands/npm-ci)
- [Docker build best practices](https://docs.docker.com/build/building/best-practices/)
- [Azure Container Registry service tiers](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-skus)
- [ACR roles and permissions](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-rbac-built-in-roles-overview)
