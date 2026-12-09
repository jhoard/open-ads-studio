import { grayExtrema, medianBackground } from "./gray-filter";

// Detect light and dark lettering against its local material, not a single border color.
// Pure, so browser preview and saved masks use exactly the same pixels.

/** A box in image fractions (0 to 1), so it survives any display size. */
export interface MaskBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const MASK_THRESHOLD = { min: 8, max: 120, default: 40 } as const;
export const MAX_MASK_BOXES = 6;
export const GLYPH_MASK_VERSION = 3;
const MIN_BOX_PX = 6;
const GROW_PX = 1; // include each glyph's anti-aliased edge

export interface PixelBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function toPixels(box: MaskBox, width: number, height: number): PixelBox | null {
  const x0 = Math.max(0, Math.floor(box.x * width));
  const y0 = Math.max(0, Math.floor(box.y * height));
  const x1 = Math.min(width - 1, Math.ceil((box.x + box.width) * width) - 1);
  const y1 = Math.min(height - 1, Math.ceil((box.y + box.height) * height) - 1);
  return x1 - x0 + 1 >= MIN_BOX_PX && y1 - y0 + 1 >= MIN_BOX_PX ? { x0, y0, x1, y1 } : null;
}

/**
 * Glyph mask (0 or 255 per pixel). `luma` is 0-255 luminance; `alpha`, when given, keeps the mask on the
 * product only (the cutout's opaque pixels).
 */
export function buildGlyphMask(luma: ArrayLike<number>, alpha: ArrayLike<number> | null, width: number, height: number, boxes: MaskBox[], threshold: number): Uint8Array {
  const core = new Uint8Array(width * height);
  const radius = Math.max(3, Math.round(Math.min(width, height) * 0.016));
  for (const box of boxes) {
    const px = toPixels(box, width, height);
    if (!px) continue;
    // A selection boundary must not become an image boundary for local background estimation.
    // Include the complete opening/closing and median neighborhoods, then clip selection below.
    const edgeRadius = Math.max(2, Math.round(radius / 3));
    const padding = radius * 2 + edgeRadius;
    const x0 = Math.max(0, px.x0 - padding), y0 = Math.max(0, px.y0 - padding);
    const x1 = Math.min(width - 1, px.x1 + padding), y1 = Math.min(height - 1, px.y1 + padding);
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const region = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) region[y * w + x] = luma[(y + y0) * width + x + x0];
    const opened = grayExtrema(grayExtrema(region, w, h, radius, false), w, h, radius, true);
    const closed = grayExtrema(grayExtrema(region, w, h, radius, true), w, h, radius, false);
    const background = medianBackground(region, w, h, radius * 2);
    const high = grayExtrema(background, w, h, edgeRadius, true);
    const low = grayExtrema(background, w, h, edgeRadius, false);
    const candidates = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x + x0 < px.x0 || x + x0 > px.x1 || y + y0 < px.y0 || y + y0 > px.y1) continue;
        const j = y * w + x, i = (y + y0) * width + x + x0;
        if (alpha && alpha[i] < 128) continue;
        // A broad foil/panel boundary is material, not a letter. Keep it out of the repair mask.
        if (high[j] - low[j] > threshold * 0.5) continue;
        const contrast = region[j] - background[j];
        if ((contrast > threshold && region[j] - opened[j] > threshold) || (-contrast > threshold && closed[j] - region[j] > threshold)) candidates[j] = 1;
      }
    }
    // Reject weak isolated texture; retain high-contrast punctuation even when it is very small.
    const seen = new Uint8Array(w * h), queue = new Int32Array(w * h), clean = new Uint8Array(w * h);
    for (let root = 0; root < candidates.length; root++) {
      if (!candidates[root] || seen[root]) continue;
      let head = 0, tail = 1, peak = 0;
      queue[0] = root; seen[root] = 1;
      while (head < tail) {
        const j = queue[head++], x = j % w, y = Math.floor(j / w);
        peak = Math.max(peak, Math.abs(region[j] - background[j]));
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || xx >= w || yy < 0 || yy >= h) continue;
          const next = yy * w + xx;
          if (candidates[next] && !seen[next]) { seen[next] = 1; queue[tail++] = next; }
        }
      }
      if (tail < radius * 2 && peak < threshold * 2) continue;
      for (let k = 0; k < tail; k++) clean[queue[k]] = 1;
    }
    // Print forms groups of nearby strokes. Tiny, detached reflection fragments should not be
    // pasted beside those groups. A single explicitly boxed mark remains protectable on its own.
    const nearby = grayExtrema(Float32Array.from(clean), w, h, radius, true);
    const groups = new Uint32Array(w * h), ink = [0];
    for (let root = 0; root < nearby.length; root++) {
      if (!nearby[root] || groups[root]) continue;
      const group = ink.length;
      ink.push(0);
      let head = 0, tail = 1;
      queue[0] = root; groups[root] = group;
      while (head < tail) {
        const j = queue[head++], x = j % w, y = Math.floor(j / w);
        ink[group] += clean[j];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || xx >= w || yy < 0 || yy >= h) continue;
          const next = yy * w + xx;
          if (nearby[next] && !groups[next]) { groups[next] = group; queue[tail++] = next; }
        }
      }
    }
    for (let j = 0; j < clean.length; j++) {
      if (clean[j] && (ink.length === 2 || ink[groups[j]] >= radius * radius * 2)) core[(y0 + Math.floor(j / w)) * width + x0 + j % w] = 255;
    }
  }
  const grown = new Uint8Array(core);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!core[y * width + x]) continue;
      for (let dy = -GROW_PX; dy <= GROW_PX; dy++) {
        for (let dx = -GROW_PX; dx <= GROW_PX; dx++) {
          const yy = y + dy, xx = x + dx;
          if (yy >= 0 && yy < height && xx >= 0 && xx < width && (!alpha || alpha[yy * width + xx] >= 128)) grown[yy * width + xx] = 255;
        }
      }
    }
  }
  return grown;
}

export const lumaOf = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Validate boxes from an untrusted source. */
export function parseBoxes(value: unknown): MaskBox[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_MASK_BOXES) return null;
  const boxes: MaskBox[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) return null;
    const { x, y, width, height } = item as Record<string, unknown>;
    const nums = [x, y, width, height];
    if (!nums.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1)) return null;
    if ((x as number) + (width as number) > 1.0001 || (y as number) + (height as number) > 1.0001) return null;
    boxes.push({ x: x as number, y: y as number, width: width as number, height: height as number });
  }
  return boxes;
}
