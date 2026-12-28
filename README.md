# mcpic-kit

<p><a href="https://github.com/icaromol/mcpic"><img src="https://raw.githubusercontent.com/icaromol/mcpic/main/brand/icon-48.png" alt="mcpic" width="20" height="20"></a> Part of <a href="https://github.com/icaromol/mcpic">mcpic</a>, free image tools for AI agents.</p>

Shared base for the mcpic tools.

**Status:** early. The contract, the shared configuration (`packages/config`), a minimal example (`example/`) and reusable CI and release workflows (not yet run on GitHub) exist.

- A project template for a new tool.
- Packages for what must stay the same: header, footer, colors, lint and TypeScript config.
- Reusable CI and release workflows.

A template alone is copied once and drifts, so anything that must stay equal ships as a package.

See [docs/contract.md](docs/contract.md), [docs/release.md](docs/release.md) and [docs/playbook.md](docs/playbook.md).

## Where it fits

| Part | What it is | Package |
| --- | --- | --- |
| [mcpic](https://github.com/icaromol/mcpic) | The MCP server. Run it with `npx -y @mcpic/mcp`. | `@mcpic/mcp` |
| [mcpic-svgify](https://github.com/icaromol/mcpic-svgify) | Engine: trace an image to SVG. | `@mcpic/svgify` |
| [mcpic-blur](https://github.com/icaromol/mcpic-blur) | Engine: blur an image. | `@mcpic/blur` |
| [mcpic-mask](https://github.com/icaromol/mcpic-mask) | Engine: redact parts of an image. | `@mcpic/mask` |
| [mcpic-logokit](https://github.com/icaromol/mcpic-logokit) | Engine: export a logo. | `@mcpic/logokit` |
| mcpic-kit (this repository) | The shared base: contract, configuration and an example. | `@mcpic/config` (not on npm) |
| [mcpic.app](https://mcpic.app) | The website. | |

```sh
pnpm install
pnpm check
pnpm test
pnpm build
pnpm test:e2e
```

License: [AGPL-3.0-or-later](LICENSE).
