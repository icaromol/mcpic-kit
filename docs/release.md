# Releases

How a mcpic package goes from a merge on `main` to npm and the MCP Registry, with no stored token.

## Flow

The repository has three short workflows that call this one:

| File in the tool repository | Calls | Check it reports |
| --- | --- | --- |
| `.github/workflows/ci.yml` | `reusable-verify.yml` | `ci / Verify` |
| `.github/workflows/pr-title.yml` | `reusable-pr-title.yml` | `pr-title / Conventional Commits title` |
| `.github/workflows/release.yml` | `reusable-release.yml` | none |

Copy them from [`templates/workflows/`](../templates/workflows) and pin a commit of this repository.

1. A push to `main` runs release-please, which opens or updates the release PR.
2. The same run verifies the head commit of that PR.
3. If it passes and that commit still contains the tip of `main`, the run reports the required checks as commit statuses on it, squash merges the PR (only if its head is still that commit) and starts `release.yml` again. If `main` moved during verify, the run does none of this and ends green: the run queued by that push updates the PR and verifies it again. This needs `"always-update": true` in `release-please-config.json`; without it release-please may not rebase a PR whose content did not change, and the merge never happens. `"ignore-pull-request-overrides": true` is required too: without it release-please reads `BEGIN_COMMIT_OVERRIDE` from the current body of merged PRs, which the author of a PR from a fork can still edit after the merge. With no approval step, that author would choose the version and the changelog of the next publish. The option turns overrides off for maintainers as well.
4. The second run creates the tag and the GitHub release, verifies the released commit again and packs it.
5. A job that installs nothing publishes the tarball to npm through [trusted publishing](https://docs.npmjs.com/trusted-publishers), with provenance. It runs in the `npm` environment of the tool repository (see [Only from `main`](#only-from-main)).
6. If the repository has a `server.json`, the server is published to the MCP Registry with `mcp-publisher login github-oidc`.

Nothing is published unless verify passed on the same commit in the same run. There is no approval step: merging a `feat:` or `fix:` PR ends in a publish.

**Why not just let the checks run on the release PR.** release-please opens it with `GITHUB_TOKEN`, and GitHub leaves those [workflow runs waiting for approval](https://docs.github.com/en/actions/concepts/security/github_token#when-github_token-triggers-workflow-runs). Avoiding that takes a GitHub App or a personal token stored as a secret. Verifying inside the release run needs neither. The runs waiting for approval on the release PR can be ignored.

### Only from `main`

npm publishes come from `main` only. A check of the branch in the YAML cannot enforce that, because a branch can edit the workflow it runs. Two settings outside the repository files do:

- The `publish` job declares `environment: npm`. In a reusable workflow the `environment` key goes on the job of the called workflow ([the calling job cannot use it](https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows#using-inputs-and-secrets-in-a-reusable-workflow)), and the run [belongs to the caller](https://docs.github.com/en/actions/reference/workflows-and-actions/reusing-workflow-configurations), so the environment is the one of the tool repository. Its [deployment branch rule](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#deployment-branches-and-tags) is matched against the ref of the run and allows only `main`.
- The npm trusted publisher of each package requires the environment name `npm`. A branch that removes or renames the key gets an OIDC token without that name.

Both are needed, and neither is in place until the [manual steps](#manual-steps-repository-owner) are done. GitHub [creates a missing environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) with no rules when a job first names it.

**The MCP Registry is not covered.** Its GitHub OIDC login [only looks at the repository owner](https://github.com/modelcontextprotocol/registry/blob/main/internal/api/handlers/v0/auth/github_oidc.go): it has no setting for a branch or an environment. In these workflows the Registry job runs only after the npm publish, so it does not run from another branch. But a workflow edited on a branch, in any repository of `icaromol`, can ask for `id-token: write` and publish under `io.github.icaromol/*`. Whoever can push a branch can do that.

### What verify runs

`pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test`, `pnpm build`, `pnpm run --if-present ci:extra` and, unless `e2e: false`, `pnpm test:e2e` with Chromium. Node comes from `mise.toml`, pnpm from `packageManager`.

A gate that must block a publish goes in the `ci:extra` script (size limits, audit, a Docker build, other browsers together with the `browsers` input). A job added next to `ci` in the caller's `ci.yml` does not run before a publish.

### Files in the tool repository

- `release-please-config.json` and `.release-please-manifest.json`, from [`templates/`](../templates).
- `package.json` with `repository.url` pointing exactly at the repository, as an object: `{ "type": "git", "url": "git+https://github.com/icaromol/<repo>.git" }`.
- With a `server.json`, add this to the package in `release-please-config.json`, so both versions move with the package:

```json
"extra-files": [
  { "type": "json", "path": "server.json", "jsonpath": "$.version" },
  { "type": "json", "path": "server.json", "jsonpath": "$.packages[*].version" }
]
```

## Manual steps (repository owner)

### Once per repository

1. **Settings → Actions → General → Workflow permissions:** turn on "Allow GitHub Actions to create and approve pull requests". The default token permission stays read only.

   ```sh
   gh api -X PUT repos/icaromol/<repo>/actions/permissions/workflow \
     -f default_workflow_permissions=read -F can_approve_pull_request_reviews=true
   ```

2. **Settings → General → Pull Requests:** allow squash merging, with the PR title as the commit title.

   ```sh
   gh api -X PATCH repos/icaromol/<repo> -F allow_squash_merge=true \
     -f squash_merge_commit_title=PR_TITLE -f squash_merge_commit_message=BLANK
   ```

3. **Rules for `main`:** require exactly `ci / Verify` and `pr-title / Conventional Commits title`, with 0 required approvals. Any other required check, or a required review, blocks the release PR. If the names differ, pass them in the `required-statuses` input.
4. If the repository restricts which actions may run, allow the ones used by the reusable workflows.
5. **Settings → Environments → New environment:** name it `npm`. Under "Deployment branches and tags" choose **Selected branches and tags** and add one rule: ref type **Branch**, name `main`. Add no other rule, and do not use "Protected branches only", which allows every protected branch. No secrets and no required reviewers. Do this before `release.yml` first runs.

   ```sh
   gh api -X PUT repos/icaromol/<repo>/environments/npm \
     -F 'deployment_branch_policy[protected_branches]=false' \
     -F 'deployment_branch_policy[custom_branch_policies]=true'
   gh api -X POST repos/icaromol/<repo>/environments/npm/deployment-branch-policies \
     -f name=main -f type=branch
   # Must list only "branch main".
   gh api repos/icaromol/<repo>/environments/npm/deployment-branch-policies \
     --jq '.branch_policies[] | .type + " " + .name'
   ```

   Rules on environments work in public repositories on every plan; a private one [needs a paid plan](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#deployment-branches-and-tags).

### Once per npm package

npm only accepts a trusted publisher for a package that already exists.

1. **A name that is not on npm yet:** publish its first version by hand, from a clean checkout of a commit of `main` with green CI. npm asks for the two-factor code, and this version has no provenance.

   ```sh
   pnpm install --frozen-lockfile
   pnpm pack
   npm publish ./<file>.tgz --access public
   ```

2. **Register the publisher** on npmjs.com → package → Settings → Trusted publishing → GitHub Actions:

   | Field | Value |
   | --- | --- |
   | Organization or user | `icaromol` |
   | Repository | the tool repository, not `mcpic-kit` |
   | Workflow filename | `release.yml` |
   | Environment name | `npm` |
   | Allowed actions | **`npm publish`** must be ticked; a new configuration only allows staged publishing by default |

   Or, with npm 11.15 or newer:

   ```sh
   npm trust github <package> --file release.yml --repository icaromol/<repo> --environment npm --allow-publish
   ```

   Delete any other trusted publisher of the package: one without the environment name lets any branch publish. An existing one cannot be edited; delete it and create it again.

   npm does not validate these fields when saving, and a new configuration [expires if it does not publish within 2 days](https://docs.npmjs.com/trusted-publishers). Register it when a release is about to happen.

3. After the first publish from CI works, set Settings → Publishing access → "Require two-factor authentication and disallow tokens".

| Package | Repository | On npm on 2026-12-28 |
| --- | --- | --- |
| `@mcpic/blur` | mcpic-blur | 0.11.1 |
| `@mcpic/svgify` | mcpic-svgify | 1.6.0 |
| `@mcpic/mask` | mcpic-mask | 0.10.2 |
| `@mcpic/logokit` | mcpic-logokit | 0.3.0 |
| `@mcpic/mcp` | mcpic | 0.4.0 |
| `@mcpic/config` | mcpic-kit | no |

`mcpic-kit` itself does not call these workflows yet, so `@mcpic/config` is not released by them.

## Starting release-please on an existing repository

release-please needs to know the last published version. Make these three agree **before** adding `release.yml`: the version on npm (`npm view <package> version`), `.release-please-manifest.json` and a `v<version>` tag with a GitHub release. On 2026-12-28 they did not in every repository (for example, a manifest behind both the tag and npm).

**Published, no tag:**

1. Find the commit that was published (`npm view <package>@<version> gitHead` when npm recorded it; a tarball published by hand may not have it, then find it in the history).
2. Tag it and create the release:

   ```sh
   gh release create v<version> --repo icaromol/<repo> --target <full sha> --title v<version> --notes "Release before release-please."
   ```

3. Set the manifest to `{ ".": "<version>" }` and add `"bootstrap-sha": "<full sha>"` at the top level of the config, so the first changelog starts there. The key is ignored after the first release PR is merged.

**Tag exists, no GitHub release:** `gh release create v<version> --repo icaromol/<repo> --verify-tag`, then check the manifest.

**Never published:** set the manifest to `{}` and `"initial-version": "0.1.0"` in the config. Publish the first version by hand (above) from the commit release-please tags, or publish by hand first and follow "Published, no tag".

Add the config, the manifest and the workflows in one PR with a `ci:` title, which does not release anything by itself.

## When something goes wrong

| Situation | What to do |
| --- | --- |
| Hold releases | `gh workflow disable release.yml --repo icaromol/<repo>`. Closing the release PR is not enough: the next push opens it again. |
| Verify fails on the release PR | Nothing was merged. Fix `main`; the PR updates and is verified again. For a flaky test, "Re-run failed jobs". |
| The release PR is behind `main` and was not merged | Nothing to do: the run queued by the newer push updates and verifies it. If the PR stays behind, set `"always-update": true` in `release-please-config.json`. |
| Merge refused | Read the step's log: a required check or review that the run does not report, or the PR head moved. |
| Release PR merged but the second run did not start | "Re-run failed jobs": the merge job sees the PR is already merged and only starts the run. Or `gh workflow run release.yml --repo icaromol/<repo> --ref main`. |
| Verify fails on the released commit | The tag and GitHub release exist, npm has nothing. "Re-run failed jobs" if flaky; otherwise land a `fix:`, which releases the next version. |
| The publish job is refused because the branch is not allowed to deploy to `npm` | The run is not on `main`. That is the rule working; start it on `main`. |
| npm or MCP Registry publish fails | Fix the cause (usually the trusted publisher fields) and "Re-run failed jobs". Published versions are skipped. |
| The tag exists, npm does not have the version and no job can be re-run | The release job failed after tagging. Land a `fix:` to release the next version, or publish from the tag by hand. |
| A bad version is on npm | `npm dist-tag add <package>@<good version> latest`, `npm deprecate <package>@<bad version> "<reason>"`, then land a `fix:`. Do not unpublish: the number can never be used again. |
| A bad version is in the MCP Registry | `mcp-publisher login github`, then `mcp-publisher status --status deprecated --message "<reason>" io.github.icaromol/mcpic <version>`. |

## Not proven yet

Linting and local tests cannot show these. Check them on the first real release:

- the commit statuses satisfy the branch rules, and the runs waiting for approval do not block the merge;
- `gh pr merge` and `gh workflow run` work with `GITHUB_TOKEN` in the repository;
- release-please names the release PR branch `release-please--branches--main...` and returns the released commit;
- npm accepts the OIDC token of the reusable workflow and attaches provenance to the tarball;
- the `npm` environment refuses a run started on another branch, and npm refuses a token from a job without the environment;
- the MCP Registry accepts the OIDC login.
