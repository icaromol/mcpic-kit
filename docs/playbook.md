# Playbook

Lessons from building the mcpic tools, each with the rule that came out of it. Release steps are in [release.md](release.md).

## Writing a task for an automated agent

- **A task that lists the files it may touch must include the ones its checks force it to touch.** In the redaction tool, stories were rejected whole because passing lint meant editing `biome.json` or a file outside the list. List lint and build config and the callers of a changed API, and tell the agent to stop and name the file instead of editing it.
- **A commit message rule that matches words does not read context.** A story was thrown away because the message named the vendor of a key format the code detects. Say it generically in commit messages.
- **An agent's shell is more restricted than yours.** Heredocs, `sed -i`, inline `node -e`, chained commands and `/tmp` were refused and retried. Say which commands the checks need and have files written with the editor tool.
- **Run fast checks while working and the slow suite once, in the foreground.** A session that ran end-to-end tests in the background and polled with `sleep` spent most of its time waiting.

## Tests

- **Changing a regular expression can drop a branch with every check green.** A connection-string pattern stopped matching bracketed IPv6 hosts and camelCase names stopped matching, and only review saw it. Add a test for each branch of the old pattern before editing it.
- **Browser code needs the browsers the project supports.** A regex modifier group `(?-i:)` passed every check and breaks on Safari before 26. No check here runs an old browser, so read the build target before using new syntax.
- **A substring assertion can pass by accident.** `toContain("trace")` also matches "traces" and "tracer". Match the word you mean.
- **Wait for the content before measuring the layout.** A 360 px overflow test measured before the text had loaded, so it could not fail.
- **A preview server can go to the background and keep the port.** Astro 7 detaches `astro preview` in some agent environments, which shows up as `webServer exited early` and then "port already used". Set `ASTRO_PREVIEW_BACKGROUND=0` in the Playwright `webServer`.

## Releases and public text

- **A PR opened with `GITHUB_TOKEN` does not run its checks by itself.** A release PR with a required check waits for a click forever. See [release.md](release.md).
- **npm validates the caller's file name** when the publish happens in a reusable workflow, and only when publishing: a typo shows up on release day.
- **The manifest, the tags and npm drift apart.** Versions published by hand leave release-please behind. Compare the three before turning it on.
- **Renaming a tool changes docs before the release exists.** Until the version with the new name is on npm, say that the name ships with the next release, in the README and in the package README.
- **A claim of privacy or availability goes stale.** Pages kept saying the MCP server was unpublished after it was on npm. Add a test over the built pages for wording that must not come back.

## Working with forks

- **`gh` may resolve to the original repository** in a clone that also has an `upstream` remote. Pass `-R owner/repo`, especially before anything that writes.
