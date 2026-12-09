import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { buildGlyphMask, lumaOf, MASK_THRESHOLD } from "@/lib/glyph-mask";
import type { Rect } from "@/lib/types";
import { store } from "./store";

/** The sleeve is stationary during a reveal; protect its print rather than freezing a full panel. */
export async function revealProtection(image: string, rect: Rect): Promise<string> {
  const bytes = await readFile(image);
  const { data, info } = await sharp(bytes).flatten({ background: "#ebe9e5" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const luma = Float32Array.from({ length: info.width * info.height }, (_, i) => lumaOf(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]));
  const mask = buildGlyphMask(luma, null, info.width, info.height, [{ x: rect.x / info.width, y: rect.y / info.height, width: rect.width / info.width, height: rect.height / info.height }], MASK_THRESHOLD.default);
  if (!mask.some(value => value > 0)) throw new Error("No sleeve print was found to protect in this reveal.");
  const hash = createHash("sha256").update("reveal-ink-v1:").update(bytes).update(JSON.stringify(rect)).digest("hex");
  const key = `video-masks/${hash}.png`;
  await store().putFile(key, await sharp(Buffer.from(mask), { raw: { width: info.width, height: info.height, channels: 1 } }).png().toBuffer(), "image/png");
  return `store:${key}`;
}
