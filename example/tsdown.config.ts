import { toolBuild } from "@mcpic/config/tsdown";
import { defineConfig } from "tsdown";

export default defineConfig({
  ...toolBuild,
  entry: {
    core: "src/core/invert.ts",
    react: "src/react/invert-editor.tsx",
    mcp: "src/mcp/tools.ts",
  },
});
