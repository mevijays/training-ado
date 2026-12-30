# Module 2 labs: Version control with Git

**Theory:** [Module 2](../theory/02-version-control-with-git.md) · **Before you start:** [Lab 0](00-setup.md)

| Lab | Topic | Needs |
| --- | --- | --- |
| 2.1 | First repository and essential commands | Git |
| 2.2 | Branch, merge, diff and log | Git |
| 2.3 | Remotes, push, pull, fork | GitHub |
| 2.4 | Create and resolve merge conflicts | Git |
| 2.5 | Simulate the branching strategies | Git |
| 2.6 | Git worktree for parallel work | Git |
| 2.7 | Branch policies in Azure Repos | Azure DevOps |
| 2.8 | Rulesets in GitHub | GitHub |
| 2.9 | 🤖 Rules and reviews for Copilot | GitHub, Copilot |
| 2.10 | Permissions and tags | Azure DevOps |
| 2.11 | Traceability and deep links | Azure DevOps |
| 2.12 | Git hooks | Git |
| 2.13 | Recover data | Git |
| 2.14 | Remove a secret from history | Git |
| 2.15 | Migrate from Azure DevOps to GitHub | Both |

The local labs use a throw-away folder. Nothing is sent anywhere.

## Lab 2.1 First repository and essential commands

```bash
mkdir -p ~/git-lab && cd ~/git-lab && git init -b main
```

```bash
git config user.name "Lab User" && git config user.email "lab@example.com"
```

Create a file and follow it through the three areas:

```bash
printf 'timeout: 30\nretries: 2\n' > app.yml && git status --short
```

`??` means untracked.

```bash
git add app.yml && git status --short
```

`A` means staged.

```bash
git commit -m "Add app settings" && git status
```

**Expected result:** *nothing to commit, working tree clean*.

Now change and compare:

```bash
echo 'debug: false' >> app.yml && git diff
```

```bash
git add app.yml && echo 'color: blue' >> app.yml && git diff --staged && echo ---- && git diff
```

**Question:** why do the two outputs differ? `--staged` compares the staging area with the last commit. Plain `diff` compares the working tree with the staging area.

```bash
git restore app.yml && git commit -m "Add debug setting"
```

## Lab 2.2 Branch, merge, diff and log

```bash
git switch -c feature/logging && echo 'log: info' >> app.yml && git commit -am "Add log level"
```

`git switch -c` does the same as `git checkout -b`.

```bash
git switch main && git diff main feature/logging
```

```bash
git merge --no-ff feature/logging -m "Merge feature/logging"
```

```bash
git log --oneline --graph --all
```

Useful searches:

```bash
git log -p -1 && git log --author="Lab" --since="1 day ago" --oneline && git log -S "debug" --oneline
```

`-S` finds the commits that added or removed a text. `git blame app.yml` shows who changed each line.

```bash
git branch -d feature/logging
```

## Lab 2.3 Remotes, push, pull and fork

**Part A: two clones simulate two people.** No server is needed.

```bash
cd ~ && git clone --bare git-lab team.git && git clone team.git asha && git clone team.git ravi
```

```bash
cd ~/asha && git config user.name Asha && git config user.email asha@example.com && echo 'asha: 1' > asha.txt && git add . && git commit -m "Asha's change" && git push
```

```bash
cd ~/ravi && git config user.name Ravi && git config user.email ravi@example.com && echo 'ravi: 1' > ravi.txt && git add . && git commit -m "Ravi's change" && git push
```

**Expected result:** Ravi's push is **rejected** (*fetch first*). Fix it:

```bash
git fetch && git log --oneline HEAD..origin/main && git pull --rebase && git push
```

**Part B: fork on GitHub.** Fork a public repository and connect the original as `upstream`:

```bash
gh repo fork octocat/Spoon-Knife --clone && cd Spoon-Knife && git remote -v
```

```bash
git switch -c my-change && echo "Hello" >> README.md && git commit -am "Say hello" && git push -u origin my-change
```

Open the fork in the browser and look at **Contribute → Open pull request**. **Do not submit it**: it would go to a real repository. To practise the whole flow, open the pull request inside your own fork:

```bash
gh pr create --repo $GH_OWNER/Spoon-Knife --base main --head my-change --title "Practice" --body "Practice pull request"
```

Keep a fork up to date with `gh repo sync $GH_OWNER/Spoon-Knife`.

## Lab 2.4 Create and resolve merge conflicts

```bash
cd ~/git-lab && git switch -c longer && sed -i.bak 's/timeout: 30/timeout: 60/' app.yml && rm app.yml.bak && git commit -am "Use 60 seconds"
```

```bash
git switch main && sed -i.bak 's/timeout: 30/timeout: 10/' app.yml && rm app.yml.bak && git commit -am "Use 10 seconds"
```

```bash
git merge longer
```

**Expected result:** `CONFLICT (content)`. Look at it:

```bash
git status && git diff
```

Resolve it:

1. Open `app.yml`. Decide which value is right, for example `45`. Delete the three marker lines.
2. Finish:

   ```bash
   git add app.yml && git commit -m "Merge longer: agree on 45 seconds"
   ```

**Repeat with other strategies.** Go back one step and try again:

```bash
git reset --hard HEAD~1 && git merge -X theirs longer -m "Merge longer, take their lines" && cat app.yml
```

`-X theirs` chooses the other side only for conflicting lines. During a **rebase**, *ours* and *theirs* are swapped, because your commits are replayed on top of the other branch.

Show the original text in conflicts, which makes them easier to understand:

```bash
git config --global merge.conflictStyle zdiff3
```

**In the portal:** create the same conflict with a pull request in Azure Repos. The PR shows *Conflicts* and can be resolved in the browser on the **Conflicts** tab.

## Lab 2.5 Simulate the branching strategies

Run each one and compare the graphs.

### Feature branch / GitHub flow

```bash
mkdir ~/flow1 && cd ~/flow1 && git init -q -b main && git commit -q --allow-empty -m init && for f in login cart; do git switch -q -c feature/$f; echo $f > $f.txt; git add .; git commit -q -m "Add $f"; git switch -q main; git merge -q --squash feature/$f; git commit -q -m "Add $f (#PR)"; git branch -q -D feature/$f; done; git log --oneline --graph
```

A straight line: one commit for each pull request.

### Trunk-based with a feature flag

```bash
mkdir ~/flow2 && cd ~/flow2 && git init -q -b main && printf 'NEW_CART=false\n' > flags.env && git add . && git commit -q -m "Add flag, off" && echo 'step 1' > cart.txt && git add . && git commit -q -m "New cart, part 1 (hidden)" && echo 'step 2' >> cart.txt && git commit -q -am "New cart, part 2 (hidden)" && printf 'NEW_CART=true\n' > flags.env && git commit -q -am "Turn on new cart" && git log --oneline
```

Unfinished code is on `main` but switched off.

### Release branch with cherry-pick

```bash
mkdir ~/flow3 && cd ~/flow3 && git init -q -b main && echo v1 > app && git add . && git commit -q -m "Version 1" && git branch release/1.0 && echo new > feature && git add . && git commit -q -m "Feature for 2.0" && echo fixed > fix && git add . && git commit -q -m "Fix login bug" && fix=$(git rev-parse HEAD) && git switch -q release/1.0 && git cherry-pick -x $fix && git tag -a v1.0.1 -m "Release 1.0.1" && git log --oneline --graph --all
```

The fix is in both branches; the 2.0 feature is not in the release. `-x` writes the original commit ID into the message.

### Git flow

```bash
mkdir ~/flow4 && cd ~/flow4 && git init -q -b main && git commit -q --allow-empty -m init && git switch -q -c develop && git switch -q -c feature/search && echo s > s && git add . && git commit -q -m "Add search" && git switch -q develop && git merge -q --no-ff feature/search -m "Merge feature/search" && git switch -q -c release/1.0 && echo 1.0 > VERSION && git add . && git commit -q -m "Prepare 1.0" && git switch -q main && git merge -q --no-ff release/1.0 -m "Release 1.0" && git tag -a v1.0.0 -m "1.0.0" && git switch -q develop && git merge -q --no-ff release/1.0 -m "Merge release back" && git log --oneline --graph --all
```

**Discuss:** how many merges did one small feature need? When is that worth it?

More about naming: [git-branching.md](../git-branching.md) and [release-types.md](../release-types.md).

## Lab 2.6 Git worktree for parallel work

**Situation:** you are in the middle of a feature when production breaks.

```bash
cd ~/git-lab && git switch -c feature/big && echo 'half finished' > wip.txt
```

Do not stash. Create a second folder:

```bash
git worktree add ../git-lab-hotfix -b hotfix/timeout main
```

```bash
cd ../git-lab-hotfix && echo 'max: 100' >> app.yml && git commit -am "Limit connections" && cd ../git-lab && git status --short && git worktree list
```

**Expected result:** `wip.txt` is still there, untouched, and the hotfix is committed on its own branch.

```bash
git merge hotfix/timeout -m "Take the hotfix" && git worktree remove ../git-lab-hotfix && git branch -d hotfix/timeout
```

**With AI agents:** create one worktree per agent, so two agents can work at the same time without touching each other's files:

```bash
git worktree add ../agent-tests -b agent/tests main && git worktree add ../agent-docs -b agent/docs main && git worktree list
```

```bash
git worktree remove ../agent-tests && git worktree remove ../agent-docs && git branch -D agent/tests agent/docs
```

## Lab 2.7 Branch policies in Azure Repos

**Goal:** `main` changes only through reviewed, tested pull requests.

You need the pipeline `lab-first` from [Lab 1.5](01-introduction-to-devops.md#lab-15-see-the-devops-loop-once-end-to-end).

```bash
REPO_ID=$(az repos show --repository az401-app --query id -o tsv) && PIPE_ID=$(az pipelines show --name lab-first --query id -o tsv) && echo $REPO_ID $PIPE_ID
```

1. One reviewer. In a real team set `--creator-vote-counts false`. If you work alone, `true` lets you finish the lab.

   ```bash
   az repos policy approver-count create --repository-id $REPO_ID --branch main --blocking true --enabled true --minimum-approver-count 1 --creator-vote-counts true --allow-downvotes false --reset-on-source-push true --query id -o tsv
   ```

2. Linked work item:

   ```bash
   az repos policy work-item-linking create --repository-id $REPO_ID --branch main --blocking true --enabled true --query id -o tsv
   ```

3. Resolved comments:

   ```bash
   az repos policy comment-required create --repository-id $REPO_ID --branch main --blocking true --enabled true --query id -o tsv
   ```

4. Squash only:

   ```bash
   az repos policy merge-strategy create --repository-id $REPO_ID --branch main --blocking true --enabled true --allow-squash true --allow-no-fast-forward false --allow-rebase false --allow-rebase-merge false --query id -o tsv
   ```

5. Build validation:

   ```bash
   az repos policy build create --repository-id $REPO_ID --branch main --blocking true --enabled true --build-definition-id $PIPE_ID --display-name "PR build" --manual-queue-only false --queue-on-source-update-only true --valid-duration 720 --query id -o tsv
   ```

**Test each rule:**

| Try | Expected |
| --- | --- |
| `git push origin main` with a new commit | Rejected: `TF402455` |
| PR without a work item | Completion blocked |
| PR with an open comment | Completion blocked |
| PR that breaks a test | Build fails, completion blocked |
| Push again after approval | Approval removed |

**Path-based reviewers:** Project settings → Repositories → `az401-app` → Policies → `main` → **Automatically included reviewers** → add a person, path `/infra/*`, *Required*.

> The remaining labs often say "commit and push". From now on that means a branch and a pull request. If you work alone and want to go faster, set `--enabled false` on the policies with `az repos policy update`.

More about PR triggers: [pr-trigger-setup.md](../pr-trigger-setup.md).

## Lab 2.8 Rulesets in GitHub

**Goal:** the same protection with a ruleset. Use the public repository `az401-gh`.

1. Save as `ruleset.json`:

   ```json
   {
     "name": "Protect main",
     "target": "branch",
     "enforcement": "active",
     "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
     "rules": [
       { "type": "deletion" },
       { "type": "non_fast_forward" },
       { "type": "required_linear_history" },
       {
         "type": "pull_request",
         "parameters": {
           "required_approving_review_count": 0,
           "dismiss_stale_reviews_on_push": true,
           "require_code_owner_review": false,
           "require_last_push_approval": false,
           "required_review_thread_resolution": true,
           "allowed_merge_methods": ["squash"]
         }
       }
     ]
   }
   ```

   The review count is 0 because you cannot approve your own pull request in GitHub. In a team, use 1 or more.
2. Apply it:

   ```bash
   gh api repos/$GH_OWNER/az401-gh/rulesets --method POST --input ruleset.json --jq '.id'
   ```

3. Test it in the clone of `az401-gh`:

   ```bash
   git commit --allow-empty -m "Direct push" && git push
   ```

   **Expected result:** `push declined due to repository rule violations`. Undo with `git reset --hard origin/main`.
4. Protect tags. In the browser: **Settings → Rules → Rulesets → New tag ruleset**, target `v*`, turn on *Restrict updates* and *Restrict deletions*.
5. Look at **Settings → Rules → Insights** (on plans that have it) to see which rules were hit.

After [Module 9](09-github-actions-and-agentic-workflows.md), come back and add *Require status checks to pass*.

## Lab 2.9 Rules and reviews for Copilot 🤖

**Goal:** AI-written changes go through stricter gates.

1. Create the files that guide and limit the agent:

   ```text
   # file: .github/CODEOWNERS
   # The last matching line wins. Replace the name with yours.
   *                       @your-github-user
   /.github/               @your-github-user
   /AGENTS.md              @your-github-user
   ```

   ```markdown
   <!-- file: .github/copilot-instructions.md -->
   When you review code:
   - Report missing input validation, missing tests and secrets first.
   - Flag every change in `.github/workflows` and explain its effect.
   - Do not comment on formatting.
   ```

2. Edit the ruleset in the browser:
   - *Require a pull request* → **Require review from Code Owners**.
   - Check that **Require an additional approval for unattributed Copilot pull requests** is on.
   - Add the rule **Automatically request Copilot code review**.
3. Create an issue and assign it to Copilot:

   ```bash
   gh issue create --repo $GH_OWNER/az401-gh --title "Add a CONTRIBUTING.md" --body "Explain how to create a branch and a pull request. Keep it below 40 lines."
   ```

   Open the issue → **Assignees → Copilot**.
4. When the draft pull request arrives, check:
   - [ ] It was created on its own branch.
   - [ ] You can read the session log.
   - [ ] Copilot cannot merge it.
   - [ ] Workflows wait for your approval to run.
5. Ask for a change with a comment: `@copilot Add a section about commit messages.`

**Azure Repos version.** 💰 Copilot code review for Azure Repos is billed to the Azure subscription that is linked to the organization.

1. Turn it on in **Organization settings → Repositories**, then in the project, then in the repository.
2. Add `.azuredevops/copilot-instructions.md` with your review rules.
3. In a pull request add **GitHub Copilot** as a reviewer.
4. Confirm that its review does **not** count as an approval.

## Lab 2.10 Permissions and tags

1. **Repository level:** Project settings → Repositories → `az401-app` → **Security**. Select *Contributors* and set:
   - *Force push*: **Deny**
   - *Bypass policies when pushing* and *… completing pull requests*: **Not set**
2. **Only maintainers may create release branches.** At repository level, set *Create branch* to **Deny** for Contributors, then allow it for the `feature` folder:

   ```bash
   az devops security permission namespace list --query "[?name=='Git Repositories'].{id:namespaceId}" -o tsv
   ```

   The folder permission is easiest in the portal: **Repos → Branches → feature folder → ⋯ → Branch security**.

   Undo the *Deny* afterwards, or later labs will fail.
3. **Annotated tag:**

   ```bash
   cd ~/az401-app && git switch main && git pull && git tag -a v0.1.0 -m "First lab release" && git push origin v0.1.0
   ```

   ```bash
   git show v0.1.0 --stat && git describe --tags
   ```

4. **Protect it:** Repos → Tags → ⋯ → *Tag security* lets you restrict who can change it. Check the result with a user who is only a Contributor.

## Lab 2.11 Traceability and deep links

**Goal:** go from a line of code to the requirement and back.

1. Create a story and a branch from it: open the story → *Development* → **Create a branch**.
2. Commit with `#<id>` and complete a pull request.
3. **Forward:** story → Development links → commit → pull request → build → Tests tab.
4. **Backward:** Repos → Files → `app.js` → **Blame** → select a line → commit → related work items.
5. **Permanent deep link:** open a file, select **Commits**, choose one, then select lines. The address contains `version=GC<commit>`, so it always shows the same content. A link with `GBmain` changes when `main` changes.
6. **Coverage in the pull request.** Add this file in the repository root:

   ```yaml
   # file: azurepipelines-coverage.yml
   coverage:
     status:
       comments: on
       diff:
         target: 80%
   ```

   It works after [Lab 6.13](06-ci-pipelines-and-testing.md#lab-613-code-coverage) publishes coverage. The pull request then shows the coverage of the **changed** lines.
7. **GitHub:** press `y` on a file page. The address changes from the branch name to the commit ID.

## Lab 2.12 Git hooks

**Goal:** stop bad commits on your machine. The hooks are shared through the repository.

```bash
# file: .githooks/pre-commit
#!/usr/bin/env bash
# Stop a commit that contains something that looks like a secret.
set -euo pipefail

pattern='(AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{36}|-----BEGIN [A-Z ]*PRIVATE KEY-----|password[[:space:]]*=[[:space:]]*["'"'"'][^"'"'"']{6,})'

if git diff --cached --unified=0 --no-color -- . ':!.githooks' | grep -E '^\+' | grep -qiE -- "$pattern"; then
  echo "pre-commit: this change looks like it contains a secret. Commit stopped." >&2
  exit 1
fi
```

```bash
# file: .githooks/commit-msg
#!/usr/bin/env bash
# Require a work item reference: #123 or AB#123.
set -euo pipefail

if ! grep -qE '(^|[^A-Za-z0-9])(AB)?#[0-9]+' "$1"; then
  echo "commit-msg: add a work item number, for example 'Fix login #42'." >&2
  exit 1
fi
```

Remove the first line (`# file:`) when you save them, so that `#!` is on line 1. Then:

```bash
chmod +x .githooks/* && git config core.hooksPath .githooks
```

**Test:**

```bash
echo 'password = "SuperSecret1"' > bad.txt && git add bad.txt && git commit -m "Add file #1"
```

Stopped by `pre-commit`. Remove the file with `git rm --cached bad.txt && rm bad.txt`.

```bash
git commit --allow-empty -m "No number"
```

Stopped by `commit-msg`.

```bash
git commit --allow-empty -m "Test hooks #1"
```

Accepted.

**The limit:** `git commit --no-verify` skips both. That is why [Lab 10.8](10-security-and-compliance.md#lab-108-github-advanced-security-for-azure-devops-) repeats the check on the server.

## Lab 2.13 Recover data

```bash
mkdir ~/rescue && cd ~/rescue && git init -q -b main && for i in 1 2 3; do echo $i > f$i; git add .; git commit -q -m "Commit $i"; done; git log --oneline
```

**A. Undo a commit that others already have:**

```bash
git revert --no-edit HEAD && git log --oneline && ls
```

**B. "I ran `reset --hard` and lost my work":**

```bash
git reset -q --hard HEAD~3 && ls && git reflog | head -3
```

```bash
git branch rescued 'HEAD@{1}' && git log --oneline rescued
```

**C. Deleted branch:**

```bash
git branch -D rescued && git branch rescued-again 'HEAD@{1}' && git log --oneline -2 rescued-again
```

**D. One old version of a file:**

```bash
git switch -q rescued-again && echo broken > f1 && git commit -qam "Break f1" && git restore --source=HEAD~1 f1 && cat f1
```

**E. A bug that appeared "some time ago".** Let Git search with a test command:

```bash
git restore . && git bisect start HEAD HEAD~3 && git bisect run sh -c '! grep -q broken f1'; git bisect reset
```

**Expected result:** *"… is the first bad commit"* with the message *Break f1*.

**F. In Azure Repos:** delete a branch, then **Repos → Branches**, search for its **exact** name, and select **Restore branch**.

The reflog is local and entries expire (90 days by default). Changes that were never committed cannot be recovered this way.

## Lab 2.14 Remove a secret from history

**Never try this first on a real repository.** Work on a copy.

```bash
mkdir ~/leak && cd ~/leak && git init -q -b main && echo 'api_key: FAKE-KEY-12345' > config.yml && git add . && git commit -q -m "Add config" && echo 'api_key: from-vault' > config.yml && git commit -q -am "Remove key"
```

The key is gone from the file but not from history:

```bash
git log -S 'FAKE-KEY-12345' --oneline
```

Install [git-filter-repo](https://github.com/newren/git-filter-repo) (`brew install git-filter-repo` or `pipx install git-filter-repo`), then:

```bash
echo 'FAKE-KEY-12345==>REMOVED' > ../replace.txt && git filter-repo --replace-text ../replace.txt --force
```

```bash
git log -S 'FAKE-KEY-12345' --oneline | wc -l && git log -p --oneline | grep api_key
```

**Expected result:** 0 matches; the old commit now contains `REMOVED`, and commit IDs have changed.

**For a real leak, in this order:** 1. revoke the key, 2. check whether it was used, 3. rewrite, 4. force-push with the team's agreement, 5. everyone clones again, 6. ask GitHub or Microsoft support about cached copies.

**Remove a large file** the same way: `git filter-repo --strip-blobs-bigger-than 50M`.

## Lab 2.15 Migrate from Azure DevOps to GitHub

### Part A: Git data only (any plan)

1. Create an empty private target:

   ```bash
   gh repo create az401-migrated --private
   ```

2. Copy all branches and tags:

   ```bash
   git clone --mirror https://dev.azure.com/$ADO_ORG/$ADO_PROJECT/_git/az401-app migrate.git && cd migrate.git && git push --mirror https://github.com/$GH_OWNER/az401-migrated.git
   ```

   Azure Repos also has hidden `refs/pull/*` references. GitHub rejects those with *"deny updating a hidden ref"*. Branches and tags are still copied. To avoid the message, push only what you need:

   ```bash
   git push https://github.com/$GH_OWNER/az401-migrated.git 'refs/heads/*:refs/heads/*' 'refs/tags/*:refs/tags/*'
   ```

3. Verify:

   ```bash
   diff <(git ls-remote --heads --tags https://dev.azure.com/$ADO_ORG/$ADO_PROJECT/_git/az401-app | sort) <(git ls-remote --heads --tags https://github.com/$GH_OWNER/az401-migrated.git | sort) && echo identical
   ```

### Part B: with pull requests (GitHub Enterprise Cloud)

This needs an organization on GitHub Enterprise Cloud. Without one, read it as a demonstration.

```bash
gh extension install github/gh-ado2gh
```

Set `ADO_PAT` and `GH_PAT` in your terminal yourself, then:

```bash
gh ado2gh inventory-report --ado-org $ADO_ORG
```

```bash
gh ado2gh migrate-repo --ado-org $ADO_ORG --ado-team-project $ADO_PROJECT --ado-repo az401-app --github-org <github-org> --github-repo az401-app
```

Then read the migration log, which is created as an issue in the new repository, and reclaim the placeholder users.

### Part C: cut-over checklist

- [ ] Announce a freeze and lock the old repository (Project settings → Repositories → *Disable*).
- [ ] Final sync and comparison.
- [ ] Rulesets replace branch policies.
- [ ] Pipelines: change the repository source, or convert to workflows.
- [ ] New federated credentials (the subject is different).
- [ ] Connect Azure Boards to the new repository, and use `AB#<id>` from now on.
- [ ] Update links in wikis and README files.

## Clean up

```bash
rm -rf ~/git-lab ~/team.git ~/asha ~/ravi ~/flow1 ~/flow2 ~/flow3 ~/flow4 ~/rescue ~/leak ~/replace.txt
```

```bash
gh repo delete $GH_OWNER/az401-migrated
```

The second command asks you to confirm. It may need `gh auth refresh -s delete_repo` first.
