# Tool contract

The standard every mcpic tool follows. [`example/`](../example) is this document as running code.

## Rules

A mcpic tool:

1. Has an engine (the *core*) in plain TypeScript with no DOM dependency, usable in the browser and in Node.
2. Keeps its React components apart from the core.
3. Exports the definition of its MCP tools.
4. Keeps the image on the user's device; any exception is stated in its README.

Engines may differ between tools. What is standardized is the contract.

The tool repository holds the core, the editor, the MCP definition and a minimal page to run it locally. The public site (landing pages, SEO, analytics) is not part of it.

## Layout

One repository publishes one package.

```
src/core/          engine: no DOM, no React, no Node modules
src/react/         React components (.tsx)
src/mcp/           MCP tool definitions: Node allowed, no React
page/              index.html + main.tsx, the minimal local page
e2e/               Playwright tests (*.e2e.ts)
package.json
tsconfig.json      references tsconfig.core.json, .react.json, .mcp.json, .node.json
biome.json
tsdown.config.ts
vite.config.ts     root: "page", output: dist-page/
playwright.config.ts
mise.toml
pnpm-workspace.yaml
```

- Unit tests sit next to the file they test (`*.test.ts`).
- File names are kebab-case.
- No barrel files: each export points at a real module.

| Import | Source | Content |
| --- | --- | --- |
| `@mcpic/<tool>` | `src/core/` | engine |
| `@mcpic/<tool>/react` | `src/react/` | components |
| `@mcpic/<tool>/mcp` | `src/mcp/` | `tools` |

Allowed dependencies: `react -> core <- mcp`. The page uses `react`. Biome enforces this, and the core is type-checked without the DOM or Node types.

`react` is an optional peer dependency, so the MCP server installs a tool without React.

## Core

- Takes and returns plain data (bytes, pixel buffers, numbers). No `document`, `window`, `File` or file paths. The caller does the decoding and the I/O.
- Sends nothing over the network.

## React component

- Self-contained: it needs nothing from the page around it.
- Embedding: the editor can run in an iframe served from a separate origin, so scripts on the outer page cannot read the image. Before a page carries any third-party script, the editor moves into such an iframe.

## MCP definition

`src/mcp/tools.ts` exports `tools: ToolDefinition[]`. The type is in [`example/src/mcp/tool.ts`](../example/src/mcp/tool.ts); copy it. It has no SDK dependency: the single server (`mcpic`) maps these objects to the SDK, and its type check catches a tool that drifts.

| Field | Meaning |
| --- | --- |
| `name` | `<tool>_<verb>`, for example `svgify_trace` |
| `title`, `description` | shown to the model |
| `inputSchema` | JSON Schema object with `additionalProperties: false` |
| `annotations` | `readOnlyHint`, `destructiveHint` |
| `run(args)` | returns `{ content: [{ type: "text", text }], isError? }` |

- Validate the arguments inside `run`: they come from a model.
- Input and output are absolute local paths.
- Never overwrite a file unless the caller asks for it.
- Report failures with `isError: true` instead of throwing.

## Versions

One version of each, in every repository. A change starts here.

| Tool | Version |
| --- | --- |
| Node | 26.15.1 (`mise.toml`); packages declare `>=24` |
| pnpm | 12.18.0 (`packageManager`) |
| TypeScript | 7.0.2 |
| Biome | 2.6.11 |
| tsdown | 0.23.10 |
| Vitest | 5.1.2 |
| Playwright | 1.66.0 |
| Vite | 8.4.4 |
| @vitejs/plugin-react | 6.3.1 |
| React, React DOM | 19.3.1 |
| @types/node | 26.6.12 |
| @types/react, @types/react-dom | 19.3.4, 19.3.0 |

TypeScript 7.0.2 applies to tools and to the MCP server. The public site stays on TypeScript 6, because `astro check` does not accept 7.

Pin exact versions. Copy `pnpm-workspace.yaml` from this repository (without `packages`): it refuses releases younger than 7 days and unreviewed install scripts.

## Package names

| Name | What it is | Repository |
| --- | --- | --- |
| `@mcpic/config` | shared configuration | mcpic-kit |
| `@mcpic/ui` | header, footer, colors (not created yet) | mcpic-kit |
| `@mcpic/svgify` | tool | mcpic-svgify |
| `@mcpic/blur` | tool | mcpic-blur |
| `@mcpic/mask` | tool | mcpic-mask |
| `@mcpic/logokit` | tool | mcpic-logokit |
| `@mcpic/mcp` | the MCP server, run with `npx -y @mcpic/mcp` | mcpic |

`@mcpic/example` is private and is never published.

## Shared configuration

`@mcpic/config` is the only copy. A repository extends it and adds what is its own.

```jsonc
// biome.json
{ "extends": ["@mcpic/config/biome"] }

// tsconfig.core.json (same for react, mcp, node)
{ "extends": "@mcpic/config/tsconfig/core.json", "include": ["src/core/**/*.ts"] }
```

```ts
// tsdown.config.ts
import { toolBuild } from "@mcpic/config/tsdown";
export default defineConfig({ ...toolBuild, entry: { core: "...", react: "...", mcp: "..." } });

// playwright.config.ts
import { toolE2e } from "@mcpic/config/playwright";
export default defineConfig(toolE2e);
```

Vitest needs no configuration: unit tests are `*.test.ts`, Playwright tests are `*.e2e.ts`.

The package is not on npm yet. Until it is, depend on a pinned commit:

```json
"@mcpic/config": "github:icaromol/mcpic-kit#<commit>&path:/packages/config"
```

## Scripts

Every tool repository has these.

| Script | Command |
| --- | --- |
| `dev` | `vite` |
| `check` | `biome check --error-on-warnings . && tsc --build` |
| `test` | `vitest run --root .` (without it Vitest takes `page/` from `vite.config.ts` and finds no test) |
| `build` | `tsdown` |
| `build:page` | `vite build` |
| `preview` | `vite preview --port 4173 --strictPort` |
| `test:e2e` | `playwright test` |

In this repository `check`, `test`, `build` and `test:e2e` run from the root.

CI, PR titles and releases use the reusable workflows of this repository: see [release.md](release.md).

End-to-end tests run on Chromium with one worker. Do not run the e2e of two repositories at the same time on the dev machine.

## License

AGPL-3.0-or-later.
