# Module 8 theory: Package management

**Exam area:** Design and implement build and release pipelines (35–40%)
**Practice this:** [Module 8 labs](../labs/08-package-management.md)

## 1. Understanding package management

A **package** is a versioned, reusable unit of software with metadata. A **feed** (or registry) stores and serves packages. A package manager downloads the right versions, including dependencies of dependencies.

Why use private packages: share code without copying, release parts independently, control quality of what teams use, and keep an audit of dependencies.

**When to create a package:** the code is used by two or more products, has a stable interface, and has an owner. Otherwise keep it as a module in the same repository.

## 2. Azure Artifacts or GitHub Packages?

| | Azure Artifacts | GitHub Packages |
| --- | --- | --- |
| Package types | NuGet, npm, Maven, Python, Cargo, **Universal Packages** | npm, Maven, Gradle, NuGet, RubyGems, **containers** |
| Upstream sources | **Yes**: public registries and other feeds | No general upstream proxy |
| Quality promotion | **Views**: `@local`, `@prerelease`, `@release` | Tags and versions |
| Permissions | Feed roles and views | Repository or package permissions |
| Sign-in in CI | Authenticate tasks, build identity | `GITHUB_TOKEN` |
| Python packages | Yes | No |
| Choose when | Azure Pipelines, need upstreams and views | Code and CI in GitHub, container images |

Container images belong in **ACR** or **ghcr.io**, not in Azure Artifacts.

Azure Artifacts includes 2 GiB free per organization; more storage needs billing.

## 3. Feeds

| | Project-scoped feed | Organization-scoped feed |
| --- | --- | --- |
| Visibility | Follows the project | Whole organization |
| URL contains project | Yes | No |
| Recommended | **Yes, default** | Company-wide sharing |

| Role | Can |
| --- | --- |
| Feed Reader | Install |
| Feed and Upstream Reader (Collaborator) | Install **and save packages from upstream** |
| Feed Publisher (Contributor) | Publish, promote |
| Feed Owner | Everything, including settings |

The pipeline identity is **`<Project> Build Service (<organization>)`**. If a pipeline gets `403` when publishing, give this identity *Feed Publisher*. If it gets an error when a **new** public package is used, it needs *Feed and Upstream Reader*.

### Package versions are immutable

After `1.2.0` is published, that number can never be used again in the feed, not even after deletion. Publish a new version instead. This guarantees that a version always means the same content.

## 4. Views

A view is a filtered, read-only window on a feed.

| View | Contains |
| --- | --- |
| `@Local` | Everything published or saved from upstream |
| `@Prerelease` | Versions you promoted for early use |
| `@Release` | Versions you promoted as ready |

You always publish to the feed (`@Local`), test, and then **promote**. Consumers use a view URL, so they only see tested versions. Promotion does not copy or rebuild the package. Promoted versions are also protected from retention deletion.

## 5. Upstream sources

An upstream lets one feed serve your packages **and** public ones.

```mermaid
flowchart LR
  D[Developer or pipeline] --> F[Your feed]
  F --> U1[npmjs.com]
  F --> U2[NuGet Gallery]
  F --> U3[Other team feed @Release]
```

- The first time someone uses a public package, the feed **saves a copy**. Your build keeps working if the original disappears.
- Configure clients with **only one** source: your feed.
- Search order: packages in your feed first, then upstreams in order.

### Dependency confusion

An attacker publishes a public package with your internal name and a higher version. Defences: one feed as the only source, the feed's protection that does **not** allow a public version of a name that exists internally (keep *Allow external versions* off), scoped names (`@contoso/ui`), and package source mapping in NuGet.

## 6. Working with package types

| Type | Client file | Authentication in pipeline | Publish |
| --- | --- | --- | --- |
| NuGet | `nuget.config` | `NuGetAuthenticate@1` | `dotnet nuget push` |
| npm | `.npmrc` | `npmAuthenticate@0` | `npm publish` |
| Maven | `pom.xml` + `settings.xml` | `MavenAuthenticate@0` | `mvn deploy` |
| Python | `pip.conf`, `.pypirc` | `PipAuthenticate@1`, `TwineAuthenticate@1` | `twine upload` |
| Universal | – | Service connection or build identity | `UniversalPackages@1` |

Commit the file with the feed URL. **Never** commit a token. The authenticate tasks add a temporary one. On a developer machine, use the credential provider or `az` sign-in rather than a PAT.

**Universal Packages** store any files (up to 4 TiB per package), for example a model or an installer.

## 7. Versioning strategy

### Semantic versioning (SemVer)

`MAJOR.MINOR.PATCH[-prerelease][+build]`

| Change | Raise | Example |
| --- | --- | --- |
| Breaks consumers | MAJOR | `1.4.2` → `2.0.0` |
| New, compatible feature | MINOR | `1.4.2` → `1.5.0` |
| Compatible fix | PATCH | `1.4.2` → `1.4.3` |

- `1.5.0-beta.1` is **lower** than `1.5.0`. `beta.2 < beta.10`.
- `+build` metadata is ignored when versions are compared.
- `0.y.z` means unstable: anything may change.

### Calendar versioning (CalVer)

Uses the date: `2026.12.1`, `26.04`. Ubuntu uses it.

| | SemVer | CalVer |
| --- | --- | --- |
| Tells you | Is the upgrade safe? | How old is it? |
| Best for | **Libraries, APIs** | **Applications, OS images, regular releases** |

Be careful: CalVer values such as `2026.12.1` are valid SemVer format, so tools treat a new year as a major change. Leading zeros (`2026.01.5`) are **not** valid SemVer and are rejected by npm and NuGet.

### Versioning dependencies

- **Applications:** commit the lock file; restore exactly (`npm ci`).
- **Libraries:** declare a compatible range so that consumers can resolve versions.
- Update often in small steps with **Dependabot** (GitHub) or an equivalent bot, and let CI test it.
- Remove "floating" versions (`*`, `latest`) from release builds.
- Record what you ship in an **SBOM** (software bill of materials).

### Versioning pipeline artifacts

A version must lead you back to the source.

| Item | Suggested version |
| --- | --- |
| Run name | `name: $(Date:yyyyMMdd)$(Rev:.r)` or a SemVer value |
| CI package | `1.5.0-ci.$(Build.BuildId)` |
| Release package | `1.5.0`, from a Git tag |
| Container image | `1.5.0` and the commit SHA |

Tools such as GitVersion or `counter()` in Azure Pipelines calculate the number: `$[counter(variables['majorMinor'], 0)]` restarts at 0 when `majorMinor` changes.

## 8. Pipeline artifacts and packages

| | Pipeline artifact | Package in a feed |
| --- | --- | --- |
| Purpose | Move files between jobs, stages, pipelines | Share with other teams and products |
| Lifetime | Removed with the run | Until deleted or retention limit |
| Version | Belongs to a run | Own version number |
| Tasks | `publish` / `download` shortcuts, `PublishPipelineArtifact@1` | Package manager commands |

GitHub Actions uses `actions/upload-artifact` and `actions/download-artifact`.

## 9. Retention

- Feed setting: **maximum number of versions per package**, and days to keep recently downloaded packages.
- Versions in a **view** are never deleted by retention.
- Deleted packages stay in the recycle bin for 30 days.

## 10. Exam cues

- "Consumers must see only tested packages" → **views** and promote to `@Release`.
- "Build must survive when npmjs.com is down" → **upstream sources**.
- "Pipeline cannot publish, 403" → Build Service identity needs **Feed Publisher (Contributor)**.
- "Store a 10 GB file as a version" → **Universal Package**.
- "Breaking API change" → **MAJOR**.
- "Same version must be republished" → not possible. Publish a new version.
- "Container image next to GitHub code" → **ghcr.io**.

## 11. Check yourself

1. Order these: `2.0.0`, `2.0.0-rc.1`, `2.0.0-beta.11`, `2.0.0-beta.2`.
2. Why should clients be configured with only one source?
3. What is the difference between promoting and republishing?
4. When is CalVer a poor choice?

<details><summary>Answers</summary>

1. `2.0.0-beta.2` < `2.0.0-beta.11` < `2.0.0-rc.1` < `2.0.0`.
2. It prevents dependency confusion and makes builds repeatable.
3. Promotion makes the same tested package visible in a view; republishing would create a different build.
4. For libraries, because consumers cannot see whether an upgrade is breaking.
</details>

## Sources

- [What are feed views?](https://learn.microsoft.com/en-us/azure/devops/artifacts/concepts/views)
- [Upstream sources](https://learn.microsoft.com/en-us/azure/devops/artifacts/concepts/upstream-sources)
- [Feed permissions](https://learn.microsoft.com/en-us/azure/devops/artifacts/feeds/feed-permissions)
- [Introduction to GitHub Packages](https://docs.github.com/en/packages/learn-github-packages/introduction-to-github-packages)
- [Semantic Versioning 2.0.0](https://semver.org/)
