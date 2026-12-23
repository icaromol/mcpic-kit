import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { tools } from "./tools.ts";

let dir = "";

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "mcpic-example-"));
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

test("writes a new file and refuses to overwrite it", async () => {
  const path = join(dir, "in.rgba");
  const output = join(dir, "out.rgba");
  await writeFile(path, new Uint8Array([0, 0, 0, 255]));
  const args = { path, output_path: output, width: 1, height: 1 };

  const first = await tools[0]?.run(args);
  expect(first?.isError).toBe(false);
  expect([...(await readFile(output))]).toEqual([255, 255, 255, 255]);

  const second = await tools[0]?.run(args);
  expect(second?.isError).toBe(true);
});

test("refuses a relative path", async () => {
  const result = await tools[0]?.run({ path: "in.rgba" });
  expect(result?.isError).toBe(true);
});
