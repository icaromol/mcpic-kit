# mcpic-kit

Shared base for the mcpic tools.

**Status:** early. The contract, the shared configuration (`packages/config`) and a minimal example (`example/`) exist.

- A project template for a new tool.
- Packages for what must stay the same: header, footer, colors, lint and TypeScript config.
- Reusable CI workflows.

A template alone is copied once and drifts, so anything that must stay equal ships as a package.

See [docs/contract.md](docs/contract.md).

```sh
pnpm install
pnpm check
pnpm test
pnpm build
pnpm test:e2e
```

License: [AGPL-3.0-or-later](LICENSE).
