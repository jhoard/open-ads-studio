import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { workDir } from "./store";

/** Model image inputs are RGB. Composite transparency first so hidden RGB cannot reappear. */
export async function modelImage(file: string): Promise<string> {
  const data = await readFile(file);
  if (!(await sharp(data).metadata()).hasAlpha) return file;
  const name = createHash("sha256").update("model-matte-v1:").update(data).digest("hex");
  const output = workDir("model-inputs", `${name}.png`);
  await mkdir(path.dirname(output), { recursive: true });
  const temporary = `${output}.${randomUUID()}.tmp`;
  await sharp(data).flatten({ background: "#ebe9e5" }).toColourspace("srgb").png().toFile(temporary);
  await rename(temporary, output);
  return output;
}
