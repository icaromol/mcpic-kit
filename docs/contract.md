# Tool contract

A mcpic tool:

1. Has an engine in plain TypeScript with no DOM dependency, usable in the browser and in Node.
2. Keeps its React components apart from the engine.
3. Exports the definition of its MCP tools.
4. Keeps the image on the user's device; any exception is stated in its README.

## Embedding

The editor is a self-contained component that can run in an iframe served from a separate origin, so scripts on the outer page cannot read the image.

## Standard stack

TypeScript, React, Vite, pnpm, Vitest, Playwright, Biome, tsdown, one Node version.
