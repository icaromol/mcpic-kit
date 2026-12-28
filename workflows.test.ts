import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dirs = [".github/workflows", "templates/workflows"];
const files = dirs.flatMap((dir) =>
  readdirSync(dir).map((name) => join(dir, name)),
);
const release = readFileSync(".github/workflows/reusable-release.yml", "utf8");

/** The `run: |` script of a named step, so the tests execute what the runner executes. */
function script(name: string): string {
  const lines = release.split("\n");
  const step = lines.findIndex((line) => line.trim() === `- name: ${name}`);
  const run = lines.findIndex((line, i) => i > step && /run: \|$/.test(line));
  expect(step, name).toBeGreaterThan(-1);
  const indent = lines[run]?.search(/\S/) ?? 0;
  const body: string[] = [];
  for (const line of lines.slice(run + 1)) {
    if (line.trim() && line.search(/\S/) <= indent) break;
    body.push(line.slice(indent + 2));
  }
  return body.join("\n");
}

/** Runs a step with fake commands that log their arguments to `calls`. */
function run(
  name: string,
  env: Record<string, string>,
  fakes: Record<string, string> = {},
  cwd = mkdtempSync(join(tmpdir(), "step-")),
) {
  const bin = mkdtempSync(join(tmpdir(), "bin-"));
  const log = join(bin, "calls.log");
  const output = join(bin, "output");
  writeFileSync(log, "");
  writeFileSync(output, "");
  for (const [command, body] of Object.entries(fakes)) {
    const path = join(bin, command);
    writeFileSync(
      path,
      `#!/bin/sh\necho "${command} $*" >>"${log}"\n${body}\n`,
    );
    chmodSync(path, 0o755);
  }
  const result = spawnSync("bash", ["-eo", "pipefail", "-c", script(name)], {
    cwd,
    encoding: "utf8",
    env: {
      PATH: `${bin}:${process.env.PATH}`,
      GITHUB_OUTPUT: output,
      GITHUB_REPOSITORY: "owner/tool",
      GITHUB_REF_NAME: "main",
      ...env,
    },
  });
  return {
    status: result.status,
    stderr: result.stderr,
    calls: readFileSync(log, "utf8").trim().split("\n").filter(Boolean),
    output: readFileSync(output, "utf8"),
  };
}

describe("workflows", () => {
  it.each(files)("pins every action by commit in %s", (file) => {
    for (const [, target] of readFileSync(file, "utf8").matchAll(
      /^\s*(?:- )?uses: (\S+)/gm,
    )) {
      expect(target).toMatch(/^(\.\/.+|[^@]+@[0-9a-f]{40})$/);
    }
  });

  it("publishes only after verifying the released commit", () => {
    expect(release).toMatch(
      /\n {2}publish:\n[^\n]+\n {4}needs: verify-release\n/,
    );
    expect(release).toMatch(
      /ref: \$\{\{ needs\.release-please\.outputs\.sha \}\}/,
    );
    expect(release).not.toMatch(/NPM_TOKEN|NODE_AUTH_TOKEN|secrets\./);
  });

  it("publishes from the environment that the npm trusted publisher requires", () => {
    const job = release
      .split("\n  publish:\n")[1]
      ?.split("\n  mcp-registry:\n")[0];
    expect(job).toMatch(/^ {4}environment: npm$/m);
  });

  it("keeps PR bodies from choosing the next release", () => {
    const config = JSON.parse(
      readFileSync("templates/release-please-config.json", "utf8"),
    );
    expect(config["ignore-pull-request-overrides"]).toBe(true);
  });
});

describe("release steps", () => {
  it.each([
    [{ sha: "abc" }, "abc"],
    [{ "packages/config--sha": "def" }, "def"],
    [{ releases_created: "false" }, ""],
  ])("reads the released commit from %o", (outputs, sha) => {
    const result = run("Find the released commit", {
      OUTPUTS: JSON.stringify(outputs),
    });
    expect(result.status).toBe(0);
    expect(result.output).toBe(`sha=${sha}\n`);
  });

  it("fails when a release was created without a commit", () => {
    const result = run("Find the released commit", {
      OUTPUTS: JSON.stringify({ releases_created: "true" }),
    });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("returned no commit sha");
    expect(result.output).toBe("");
  });

  const pull = (
    number: number,
    ref: string,
    repo = "owner/tool",
    login = "github-actions[bot]",
  ) => ({
    user: { login },
    number,
    title: "chore(main): release 1.2.0",
    head: { ref, sha: `sha${number}`, repo: { full_name: repo } },
  });

  it("finds the release PR and ignores forks, people and other branches", () => {
    const pulls = JSON.stringify([
      pull(1, "release-please--branches--main", "someone/tool"),
      pull(2, "feat/x"),
      pull(4, "release-please--branches--main", "owner/tool", "someone"),
      pull(3, "release-please--branches--main--components--tool"),
    ]);
    const result = run(
      "Find the open release PR",
      {},
      {
        gh: `cat <<'EOF'\n${pulls}\nEOF`,
      },
    );
    expect(result.output).toBe(
      "number=3\nsha=sha3\ntitle=chore(main): release 1.2.0\n",
    );
  });

  it("reports no release PR when there is none", () => {
    const result = run("Find the open release PR", {}, { gh: "echo '[]'" });
    expect(result.status).toBe(0);
    expect(result.output).toBe("");
  });

  const state = (merged: boolean, sha = "abc") =>
    `echo '${JSON.stringify({ merged, head: { sha } })}'`;

  const merge = (
    title: string,
    gh = "",
    compare = "echo 0",
    pr = state(false),
  ) =>
    run(
      "Report the checks, merge and start the publish run",
      {
        NUMBER: "7",
        SHA: "abc",
        TITLE: title,
        CONTEXTS: "ci / Verify\npr-title / Conventional Commits title\n",
        GITHUB_WORKFLOW_REF:
          "owner/tool/.github/workflows/release.yml@refs/heads/main",
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_RUN_ID: "1",
      },
      {
        gh: `case "$2" in */compare/*) ${compare}; exit ;; */pulls/7) ${pr}; exit ;; esac\n${gh}`,
      },
    );

  it.each(["chore(main): release 1.2.0", "chore: release main"])(
    "reports both checks, merges that commit and dispatches: %s",
    (title) => {
      const { status, calls } = merge(title);
      expect(status).toBe(0);
      expect(calls).toHaveLength(6);
      expect(calls[0]).toBe("gh api repos/owner/tool/pulls/7");
      expect(calls[1]).toBe(
        "gh api repos/owner/tool/compare/main...abc --jq .behind_by",
      );
      expect(calls[2]).toContain(
        "statuses/abc -f state=success -f context=ci / Verify",
      );
      expect(calls[3]).toContain(
        "context=pr-title / Conventional Commits title",
      );
      expect(calls[4]).toContain("pr merge 7");
      expect(calls[4]).toContain("--squash --match-head-commit abc");
      expect(calls[5]).toBe(
        "gh workflow run release.yml --repo owner/tool --ref main",
      );
    },
  );

  it("only dispatches when that commit is already merged", () => {
    const result = merge(
      "chore(main): release 1.2.0",
      "",
      "echo 1",
      state(true),
    );
    expect(result.status).toBe(0);
    expect(result.calls).toEqual([
      "gh api repos/owner/tool/pulls/7",
      "gh workflow run release.yml --repo owner/tool --ref main",
    ]);
  });

  it("fails when the dispatch of a merged PR fails again", () => {
    const result = merge(
      "chore(main): release 1.2.0",
      "exit 1",
      "echo 1",
      state(true),
    );
    expect(result.status).not.toBe(0);
  });

  it.each([
    ["is open", state(false)],
    ["was merged at another commit", state(true, "def")],
  ])("leaves a PR that is behind and %s alone", (_, pr) => {
    const result = merge("chore(main): release 1.2.0", "", "echo 1", pr);
    expect(result.status).toBe(0);
    expect(result.calls).toEqual([
      "gh api repos/owner/tool/pulls/7",
      "gh api repos/owner/tool/compare/main...abc --jq .behind_by",
    ]);
  });

  it("fails and writes nothing when the PR state cannot be read", () => {
    const result = merge("chore(main): release 1.2.0", "", "echo 0", "exit 1");
    expect(result.status).not.toBe(0);
    expect(result.calls).toEqual(["gh api repos/owner/tool/pulls/7"]);
  });

  it("fails and writes nothing when the comparison fails", () => {
    const result = merge("chore(main): release 1.2.0", "", "exit 1");
    expect(result.status).not.toBe(0);
    expect(result.calls).toEqual([
      "gh api repos/owner/tool/pulls/7",
      "gh api repos/owner/tool/compare/main...abc --jq .behind_by",
    ]);
  });

  it("touches nothing when the PR is not a release", () => {
    const result = merge("feat: something else");
    expect(result.status).toBe(1);
    expect(result.calls).toEqual([]);
  });

  it("does not dispatch when the merge is refused", () => {
    const result = merge(
      "chore(main): release 1.2.0",
      '[ "$1" != pr ] || exit 1',
    );
    expect(result.status).not.toBe(0);
    expect(result.calls.join("\n")).not.toContain("workflow run");
  });

  const tarballs = () => {
    const cwd = mkdtempSync(join(tmpdir(), "publish-"));
    mkdirSync(join(cwd, "tarballs"));
    mkdirSync(join(cwd, "package"));
    writeFileSync(
      join(cwd, "package/package.json"),
      JSON.stringify({ name: "@mcpic/x", version: "1.2.0" }),
    );
    spawnSync("tar", ["-czf", "tarballs/x.tgz", "package"], { cwd });
    return cwd;
  };

  it("publishes a new version with provenance", () => {
    const result = run(
      "Publish with provenance",
      {},
      { npm: '[ "$1" != view ] || exit 1' },
      tarballs(),
    );
    expect(result.status).toBe(0);
    expect(result.calls.at(-1)).toBe(
      "npm publish ./tarballs/x.tgz --access public --provenance --ignore-scripts",
    );
  });

  it("skips a version that is already on npm", () => {
    const result = run(
      "Publish with provenance",
      {},
      { npm: "echo 1.2.0" },
      tarballs(),
    );
    expect(result.status).toBe(0);
    expect(result.calls).toEqual(["npm view @mcpic/x@1.2.0 version"]);
  });
});
