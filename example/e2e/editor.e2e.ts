import { expect, test } from "@playwright/test";

test("inverts the chosen image", async ({ page }) => {
  await page.goto("/");
  // 1x1 black PNG.
  await page.getByLabel("Image").setInputFiles({
    name: "black.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC",
      "base64",
    ),
  });
  const canvas = page.getByLabel("Result");
  await expect
    .poll(() =>
      canvas.evaluate((node: HTMLCanvasElement) => [
        ...(node.getContext("2d")?.getImageData(0, 0, 1, 1).data ?? []),
      ]),
    )
    .toEqual([255, 255, 255, 255]);
});
