# Module 2 theory: Version control with Git

**Exam area:** Design and implement a source control strategy (10–15%)
**Practice this:** [Module 2 labs](../labs/02-version-control-with-git.md)

## 1. What is version control and why it matters

Version control records every change to a set of files: who changed what, when and why. It gives you history, parallel work, safe experiments, review before merge, and a single source of truth that automation can build from.

| | Centralized (TFVC, SVN) | Distributed (Git) |
| --- | --- | --- |
| History | On the server | Full copy on every clone |
| Offline commits | No | Yes |
| Branches | Server-side, heavier | Lightweight pointers |
| Azure DevOps support | TFVC (legacy) | Git (recommended) |

## 2. Basic Git concepts

| Term | Meaning |
| --- | --- |
| Repository | The project's files plus the complete history in `.git` |
| Commit | A snapshot of the whole project with a parent, author and message, identified by a hash |
| Branch | A movable pointer to a commit |
| HEAD | Pointer to what you have checked out |
| Tag | A fixed pointer to a commit, used for releases |
| Merge | Combines two lines of history |
| Remote | A named copy elsewhere, usually `origin` |

A file moves through these areas:

```mermaid
flowchart LR
  W[Working tree] -- git add --> S[Staging area] -- git commit --> L[Local repository] -- git push --> R[Remote]
  R -- git fetch --> L
  R -- git pull --> W
```

`git pull` is `git fetch` followed by a merge (or a rebase if configured).

## 3. Essential commands

| Command | What it does |
| --- | --- |
| `git init` | Create a repository |
| `git clone <url>` | Copy a remote repository |
| `git status` | Show changed, staged and untracked files |
| `git add <file>` | Stage changes |
| `git commit -m "msg"` | Record staged changes |
| `git push` / `git pull` | Send / get and integrate commits |
| `git branch` | List or create branches |
| `git switch <b>` (or `git checkout <b>`) | Change branch. `switch` is the newer, safer command |
| `git merge <b>` | Merge a branch into the current one |
| `git log --oneline --graph --all` | Show history as a graph |
| `git diff` / `git diff --staged` | Unstaged / staged changes |
| `git restore <file>` | Discard uncommitted changes in a file |
| `git stash` | Put changes aside temporarily |

**Good commit messages** state the reason and reference the work item: `Validate email on signup AB#123`.

## 4. Working with remotes

- **Azure Repos** supports HTTPS (Git Credential Manager with Entra sign-in is recommended) and SSH.
- **GitHub** supports HTTPS (with a token or credential manager) and SSH.
- One local repository can have several remotes, for example `origin` and `upstream`.

### Forks

A fork is a server-side copy that you own. You push to the fork and open a pull request to the original.

| Use a branch when | Use a fork when |
| --- | --- |
| Contributors are trusted team members | Contributors must not have write access |
| Internal repositories | Open source or large multi-team repositories |

Pipelines treat fork pull requests as untrusted. By default secrets are not available to them. Keep it that way.

## 5. Merge conflicts

A conflict happens when both branches change the same lines, or one deletes a file the other edits. Git marks the area:

```text
<<<<<<< HEAD
timeout: 30
=======
timeout: 60
>>>>>>> feature/longer-timeout
```

**Resolution steps:** read both sides and understand the intent → edit to the correct result → remove the markers → `git add` → `git commit` (or `git rebase --continue`) → run the tests.

**Strategies to avoid conflicts:** short-lived branches, small pull requests, integrating `main` daily, automatic formatting, and clear code ownership.

`git merge --abort` returns you to the state before the merge.

## 6. Merge types

| Type | Resulting history | Good for |
| --- | --- | --- |
| Merge commit (no fast-forward) | Keeps all commits plus a merge commit | Full history, audits |
| Squash | One commit per pull request | Clean `main`, easy revert |
| Rebase and fast-forward | Linear, individual commits kept | Teams with tidy commits |
| Semi-linear (Azure Repos) | Rebased, plus a merge commit | Linear with visible PR boundaries |

**Rule:** never rebase commits that other people already use. Rebasing creates new commits and rewrites shared history.

## 7. Branching strategies

| Strategy | How it works | Choose when | Watch out for |
| --- | --- | --- | --- |
| **Trunk-based** | Everyone merges to `main` at least daily; feature flags hide unfinished work | Mature CI, frequent deployment | Needs strong tests and flags |
| **Feature branch** | One short branch per change, merged by PR | Most teams | Long-lived branches drift |
| **GitHub flow** | `main` is always deployable; branch → PR → merge → deploy | Web apps, one production version | No support for several versions |
| **Release branch** | Cut `release/x.y` from `main`, stabilise there | Several supported versions | Fixes must return to `main` |
| **Git flow** | `main`, `develop`, `feature/*`, `release/*`, `hotfix/*` | Scheduled, versioned releases | Heavy; slows down CI/CD |

```mermaid
gitGraph
  commit id: "A"
  branch feature/login
  commit id: "B"
  checkout main
  merge feature/login id: "PR"
  branch release/1.0
  commit id: "fix" tag: "v1.0.1"
  checkout main
  cherry-pick id: "fix"
```

**Release flow** (used by Microsoft teams) is trunk-based plus release branches: fix in `main` first, then cherry-pick to the release branch. This prevents a bug returning in the next release.

### Git worktree

`git worktree` checks out several branches of one repository into different folders at the same time, sharing one `.git` database.

- Fix an urgent bug without stashing current work.
- Run a long test on one branch while coding on another.
- Give each **AI agent** its own folder and branch so parallel agents never overwrite each other.

One branch can be checked out in only one worktree at a time.

## 8. Pull request workflows

A pull request (PR) proposes a merge and is where review, automated checks and discussion meet. Good PRs are small, linked to a work item, and explain *why*.

### Branch policies (Azure Repos)

| Policy | Effect |
| --- | --- |
| Minimum number of reviewers | Requires approvals; can block self-approval and reset votes on new pushes |
| Check for linked work items | Enforces traceability |
| Check for comment resolution | All comments must be resolved |
| Limit merge types | For example squash only |
| Build validation | A pipeline must succeed. This is how PR triggers work for Azure Repos |
| Status checks | External services must report success |
| Automatically included reviewers | Adds people or groups by path |

Any **required** policy means changes can reach the branch only through a PR, and the branch cannot be deleted. Two permissions can override policy: *Bypass policies when completing pull requests* and *Bypass policies when pushing*. Give them to almost nobody.

### Rulesets and branch protection (GitHub)

Rulesets are the modern form of branch protection. Several rulesets can apply at once, they can target branches or tags, they can be set at organization level, and they can run in *evaluate* mode first (GitHub Enterprise).

| Need | Azure Repos | GitHub |
| --- | --- | --- |
| Reviews | Minimum reviewers | Require a pull request before merging |
| CI must pass | Build validation | Require status checks |
| Owners must review | Automatically included reviewers | `CODEOWNERS` + require code owner review |
| History style | Limit merge types | Allowed merge methods, require linear history |
| Signed commits | Not built in | Require signed commits |
| Security results | Advanced Security status checks | Require code scanning results |
| Quality and coverage | Code coverage status | Code quality and code coverage rules |
| Serialise merges | Not built in | Merge queue |

### Merge restrictions

Restrict **who** (permissions, code owners), **how** (squash only, linear history), **when** (checks, resolved comments) and **from where** (branch naming, no direct push).

## 9. Policies and rules for GitHub Copilot

AI-written code must pass the same gates as human code, plus a few extra:

- The Copilot cloud agent works on its own branch and opens a **draft PR**. It cannot approve or merge its own work.
- The person who asked for the change does not count as an independent reviewer.
- GitHub rulesets have the setting **Require an additional approval for unattributed Copilot pull requests**, on by default. If Copilot opens a PR not attributed to a person, one more approval is required than you configured.
- **Automatic Copilot code review** can be turned on in a GitHub ruleset. In Azure Repos it can be enabled per repository and requested through branch policy.
- A Copilot review is **advice**. It does not count as a required human approval.
- Guide reviews with `.github/copilot-instructions.md` (GitHub) or `.azuredevops/copilot-instructions.md` (Azure Repos).
- Protect `.github/workflows/`, `AGENTS.md` and pipeline files with `CODEOWNERS`, so an agent cannot quietly weaken its own limits.

## 10. Managing repositories

### Permissions

| Azure Repos permission | Notes |
| --- | --- |
| Read / Contribute | Clone / push |
| Contribute to pull requests | Comment and vote |
| Create branch / Create tag | Often restricted for `release/*` |
| Force push | Rewrites history. Deny broadly |
| Bypass policies | Break-glass only |

Permissions are inherited from project to repository to branch. **Deny overrides Allow** in most cases.

GitHub repository roles: Read, Triage, Write, Maintain, Admin.

### Tags

- **Lightweight tag:** a name for a commit. **Annotated tag:** stores author, date and message, and can be signed. Use annotated tags for releases.
- Tags are not pushed by default: `git push origin v1.2.0`.
- Protect tags such as `v*` with permissions or a tag ruleset.

### Traceability

Requirement → commit → PR → build → release should be linked in both directions.

| Link | How |
| --- | --- |
| Commit to work item (Azure Repos) | `#123` in the message |
| Commit or PR to work item (GitHub) | `AB#123`; `Fixes AB#123` also completes it on merge |
| PR to issue (GitHub) | `Closes #45` |
| Build to work items | Shown automatically on the run |
| Quality | Test results and coverage on the PR and run |

A **deep link** points directly to one file, line, commit or item. Use a commit hash in the URL, not a branch name, so the link does not change.

### Git hooks

Scripts that Git runs at certain events.

| Hook | Side | Use |
| --- | --- | --- |
| `pre-commit` | Client | Format, lint, secret scan |
| `commit-msg` | Client | Enforce message format or work item ID |
| `pre-push` | Client | Run quick tests |

Client hooks are not copied by `git clone` and can be skipped with `--no-verify`. Share them with `core.hooksPath`, and **always repeat important checks on the server** (pipelines, push protection).

### Recovering data

| Situation | Command |
| --- | --- |
| Undo a pushed commit safely | `git revert <hash>` (adds a new commit) |
| Undo local commits, keep changes | `git reset --soft HEAD~1` |
| Lost commit or deleted branch | `git reflog`, then `git branch rescue <hash>` |
| Restore one file from the past | `git restore --source=<hash> -- path` |
| Deleted branch in Azure Repos | Branches page → search exact name → Restore |

### Removing data

Deleting a file in a new commit does **not** remove it from history. For a leaked secret:

1. **Revoke or rotate the secret first.** Assume it is compromised.
2. Rewrite history with `git filter-repo` (recommended) or BFG.
3. Force-push all branches and tags, in agreement with the team.
4. Everyone re-clones. Old clones can push the secret back.
5. Remember forks, caches and PR references may still hold it.

For large files, use **Git LFS**. For very large repositories, use partial clone (`--filter=blob:none`), sparse checkout, or `scalar`.

### Migrating a repository from Azure DevOps to GitHub

| Method | Moves | Use when |
| --- | --- | --- |
| `git clone --mirror` + `git push --mirror` | Commits, branches, tags | You need only Git data. Works on any plan |
| **GitHub Enterprise Importer** (`gh ado2gh`) | Git source, PRs with history and attachments, work item links on PRs, repository branch policies | Moving to GitHub Enterprise Cloud |
| **Enterprise Live Migrations** (public preview) | Same scope with continuous sync and a short cutover | GitHub Enterprise Cloud **with data residency** (GHE.com), minimal downtime |

Things to check: files over 100 MiB, Git LFS objects (moved separately), pipelines (rewire or rewrite), service connections, secrets, and mapping of users ("mannequins"). Work items stay in Azure Boards; connect Boards to the new GitHub repository.

## 11. Exam cues

- "Undo a change already on `main`" → `git revert`, not `reset`.
- "Deploy many times a day, avoid long branches" → **trunk-based** with feature flags.
- "Support versions 1.x and 2.x together" → **release branches**.
- "Work on two branches at once without cloning twice" → **git worktree**.
- "Run a pipeline on every PR in Azure Repos" → **build validation policy** (the YAML `pr:` trigger is ignored for Azure Repos).
- "Password committed yesterday" → rotate first, then rewrite history.
- "Migrate with pull request history" → **GitHub Enterprise Importer**.

## 12. Check yourself

1. Why must important hook checks be repeated in the pipeline?
2. What is the difference between `git fetch` and `git pull`?
3. You fixed a bug on `release/2.1`. What must happen next?
4. Why does deleting a secret in a new commit not solve the problem?

<details><summary>Answers</summary>

1. Client hooks are optional, not cloned, and can be bypassed.
2. `fetch` only downloads commits; `pull` also integrates them into your branch.
3. The fix must also reach `main` (ideally it was made in `main` first and cherry-picked).
4. The old commit still contains it, and every clone has that commit.
</details>

## Sources

- [Git branching guidance](https://learn.microsoft.com/en-us/azure/devops/repos/git/git-branching-guidance)
- [Branch policies and settings](https://learn.microsoft.com/en-us/azure/devops/repos/git/branch-policies)
- [Available rules for rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
- [Migrations from Azure DevOps to GitHub](https://docs.github.com/en/migrations/ado/understand-migrations-from-azure-devops-to-github-enterprise-cloud)
- [Enterprise Live Migrations](https://learn.microsoft.com/en-us/azure/devops/repos/enterprise-live-migrations/overview)
