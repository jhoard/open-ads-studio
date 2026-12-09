import sharp from "sharp";
import { applyProductExposure, cleanProductBoundary, conceptExposureGamma } from "./product-finish";
import { respectSourceAlpha } from "./product-alpha";
import { readFile } from "node:fs/promises";

/** Finish the generated artwork itself. A reference or parent label must never be pasted over a new concept. */
export async function finishConcept(input: string, cutout: string, output: string): Promise<void> {
  const original = await readFile(input);
  const { data: rgb, info } = await sharp(original).flatten({ background: "#ebe9e5" }).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const generated = await sharp(cutout).ensureAlpha().resize(info.width, info.height, { fit: "fill" }).png().toBuffer();
  const alpha = await sharp(await respectSourceAlpha(generated, original)).extractChannel(3).raw().toBuffer();
  let foreground = 0;
  for (const value of alpha) if (value >= 128) foreground++;
  if (foreground < alpha.length * .01 || foreground > alpha.length * .98) throw new Error("The package could not be isolated safely for finishing.");
  const clean = cleanProductBoundary(rgb, alpha, { width: info.width, height: info.height });
  const final = applyProductExposure(clean.rgb, clean.alpha, conceptExposureGamma(clean.rgb, clean.alpha));
  await sharp(final, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toFile(output);
}
