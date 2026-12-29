import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { expect, it } from "vitest";
import { defaultFavicon } from "../src/modules/settings/defaults";

it.each([
  ["public/identidad/favicon-hechos-32.png", 32, "98c724e41c7e781008a862dbeb05a628967137ac600df110b828cf968f1fb3d5"],
  ["public/identidad/isotipo-hechos.png", 192, "d045f86126c9d3e62585448e7d87db349f6eb94bc6d472f68f843d7f0a7bf8c6"],
  ["public/identidad/apple-touch-icon-hechos-180.png", 180, "66945e418709c42f711010991d3b528f8a5bb5dfe0cce43749c781938f514fbd"],
] as const)("conserva el PNG oficial %s", async (path, size, digest) => {
  const content = await readFile(path);
  expect(createHash("sha256").update(content).digest("hex")).toBe(digest);
  const image = sharp(content);
  expect(await image.metadata()).toMatchObject({ format: "png", width: size, height: size, channels: 4, hasAlpha: true });
  const stats = await image.stats();
  expect(stats.channels[3]).toMatchObject({ min: 0, max: 255 });
});

it("usa la variante oficial de 32 píxeles para la pestaña", () => {
  expect(defaultFavicon).toBe("/identidad/favicon-hechos-32.png");
});
