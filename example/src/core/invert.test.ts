import { expect, test } from "vitest";
import { invert } from "./invert.ts";

test("inverts color and keeps alpha", () => {
  const data = new Uint8ClampedArray([0, 100, 255, 128]);
  expect([...invert({ width: 1, height: 1, data }).data]).toEqual([
    255, 155, 0, 128,
  ]);
});

test("rejects data that does not match the size", () => {
  const data = new Uint8ClampedArray(4);
  expect(() => invert({ width: 2, height: 1, data })).toThrow("data length");
});
