import { readFile, writeFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { invert } from "../core/invert.ts";
import type { ToolDefinition, ToolResult } from "./tool.ts";

function reply(text: string, isError = false): ToolResult {
  return { content: [{ type: "text", text }], isError };
}

async function run(args: Record<string, unknown>): Promise<ToolResult> {
  const { path, output_path: output, width, height } = args;
  if (typeof path !== "string" || !isAbsolute(path)) {
    return reply("path must be an absolute path", true);
  }
  if (typeof output !== "string" || !isAbsolute(output)) {
    return reply("output_path must be an absolute path", true);
  }
  if (typeof width !== "number" || typeof height !== "number") {
    return reply("width and height must be numbers", true);
  }
  try {
    const data = new Uint8ClampedArray(await readFile(path));
    const result = invert({ width, height, data });
    // "wx" fails if the file exists: a tool never overwrites on its own.
    await writeFile(output, result.data, { flag: "wx" });
  } catch (error) {
    return reply(error instanceof Error ? error.message : String(error), true);
  }
  return reply(`Wrote ${output}`);
}

export const tools: ToolDefinition[] = [
  {
    name: "example_invert",
    title: "Invert a raw RGBA image",
    description:
      "Inverts the colors of a local raw RGBA file, on this machine, and writes a new file.",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string", description: "Absolute path of the input." },
        output_path: {
          type: "string",
          description: "Absolute path of the output. Must not exist.",
        },
        width: { type: "number", description: "Width in pixels." },
        height: { type: "number", description: "Height in pixels." },
      },
      required: ["path", "output_path", "width", "height"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
    run,
  },
];
