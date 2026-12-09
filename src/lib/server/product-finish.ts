import { grayExtrema, medianBackground } from "../gray-filter";

interface Size { width: number; height: number }
const luminance = (rgb: Buffer, i: number) => .2126 * rgb[i * 3] + .7152 * rgb[i * 3 + 1] + .0722 * rgb[i * 3 + 2];

/** Remove the source material from antialiased print edges before compositing onto new material. */
export function isolatePrint(rgb: Buffer, mask: Buffer, size: Size, radius: number): { color: Buffer; alpha: Buffer } {
  const n = mask.length, background = Buffer.alloc(rgb.length);
  for (let c = 0; c < 3; c++) {
    const plane = medianBackground(Float32Array.from({ length: n }, (_, i) => rgb[i * 3 + c]), size.width, size.height, radius);
    for (let i = 0; i < n; i++) background[i * 3 + c] = plane[i];
  }
  const contrast = Float32Array.from({ length: n }, (_, i) => Math.abs(luminance(rgb, i) - luminance(background, i)));
  const peak = grayExtrema(contrast, size.width, size.height, Math.max(2, Math.round(radius / 3)), true);
  const color = Buffer.from(rgb), alpha = Buffer.alloc(n);
  for (let i = 0; i < n; i++) {
    if (!mask[i] || peak[i] < 16) continue;
    const a = contrast[i] / peak[i];
    if (a < .02) continue;
    alpha[i] = Math.round(a * 255);
    for (let c = 0; c < 3; c++) color[i * 3 + c] = Math.max(0, Math.min(255, Math.round((rgb[i * 3 + c] - background[i * 3 + c] * (1 - a)) / a)));
  }
  return { color, alpha };
}

export interface ProductBoundary {
  alpha: Buffer;
  pixels: number[];
  foreground: number[];
  background: number[];
  weights: number[];
}

/** Fixed matte geometry can be prepared once and reused on every frame of a stationary product. */
export function prepareProductBoundary(renderAlpha: Buffer, size: Size, sourceAlpha?: Buffer, minimumInset = 0): ProductBoundary {
  const { width, height } = size, n = width * height;
  const radius = Math.max(1, Math.round(Math.min(width, height) / 400));
  const alpha = Buffer.from(renderAlpha);
  if (sourceAlpha) {
    const source = Float32Array.from(sourceAlpha);
    const sourceMin = grayExtrema(source, width, height, radius * 2, false);
    const sourceMax = grayExtrema(source, width, height, radius * 4, true);
    const target = Float32Array.from(renderAlpha);
    const targetMin = grayExtrema(target, width, height, radius * 2, false);
    const targetMax = grayExtrema(target, width, height, radius * 2, true);
    // Constrain a coincident edge to the original transparency. A displaced model contour
    // (for example a changed top seal) must not create a hole in the rendered subject.
    for (let i = 0; i < n; i++) if (sourceMin[i] <= 5 && sourceMax[i] >= 250 && targetMin[i] <= 5 && targetMax[i] >= 250) alpha[i] = Math.min(alpha[i], sourceAlpha[i]);
  }
  const plane = Float32Array.from(alpha);
  const inset = Math.max(radius, minimumInset);
  const inside = grayExtrema(plane, width, height, inset, false);
  // Removed product pixels still contain product RGB. Background samples must be outside
  // both silhouettes, otherwise a shifted source edge leaves the old contour behind.
  const occupied = Float32Array.from(alpha, (value, i) => Math.max(value, renderAlpha[i]));
  const outside = grayExtrema(occupied, width, height, inset, true);
  const distance = new Uint8Array(n).fill(255), queue = new Int32Array(n);
  let head = 0, tail = 0;
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const i = y * width + x, on = alpha[i] >= 128, wasOn = renderAlpha[i] >= 128;
    if ([i - 1, i + 1, i - width, i + width].some(j => (alpha[j] >= 128) !== on || (renderAlpha[j] >= 128) !== wasOn)) { distance[i] = 0; queue[tail++] = i; }
  }
  const reach = radius * 2;
  while (head < tail) {
    const i = queue[head++], x = i % width, y = Math.floor(i / width);
    if (distance[i] >= reach) continue;
    for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, y > 0 ? i - width : -1, y < height - 1 ? i + width : -1]) {
      if (j >= 0 && distance[j] === 255) { distance[j] = distance[i] + 1; queue[tail++] = j; }
    }
  }
  const plan: ProductBoundary = { alpha, pixels: [], foreground: [], background: [], weights: [] };
  const search = Math.max(radius * 4, inset * 2 + 2);
  for (let i = 0; i < n; i++) {
    if (distance[i] > reach) continue;
    const x = i % width, y = Math.floor(i / width);
    let foreground = -1, background = -1, foregroundDistance = Infinity, backgroundDistance = Infinity;
    for (let dy = -search; dy <= search; dy++) for (let dx = -search; dx <= search; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || xx >= width || yy < 0 || yy >= height) continue;
      const j = yy * width + xx, d = dx * dx + dy * dy;
      if (inside[j] >= 250 && d < foregroundDistance) { foreground = j; foregroundDistance = d; }
      if (outside[j] <= 5 && d < backgroundDistance) { background = j; backgroundDistance = d; }
    }
    if (foreground < 0 || background < 0) continue;
    plan.pixels.push(i); plan.foreground.push(foreground); plan.background.push(background);
    plan.weights.push(renderAlpha[i] - alpha[i] > 32 ? 1 : Math.exp(-.5 * (distance[i] / radius) ** 2));
  }
  return plan;
}

export function applyProductBoundary(rgb: Buffer, plan: ProductBoundary): { rgb: Buffer; alpha: Buffer } {
  const out = Buffer.from(rgb), { alpha } = plan;
  for (let k = 0; k < plan.pixels.length; k++) {
    const i = plan.pixels[k], foreground = plan.foreground[k], background = plan.background[k], weight = plan.weights[k], a = alpha[i] / 255;
    for (let c = 0; c < 3; c++) {
      const clean = rgb[foreground * 3 + c] * a + rgb[background * 3 + c] * (1 - a);
      out[i * 3 + c] = Math.round(rgb[i * 3 + c] * (1 - weight) + clean * weight);
    }
  }
  return { rgb: out, alpha };
}

/** Reconstruct only a narrow matte boundary from uncontaminated foreground and scene samples. */
export function cleanProductBoundary(rgb: Buffer, renderAlpha: Buffer, size: Size, sourceAlpha?: Buffer, minimumInset = 0): { rgb: Buffer; alpha: Buffer } {
  return applyProductBoundary(rgb, prepareProductBoundary(renderAlpha, size, sourceAlpha, minimumInset));
}

/** Lift a darkened product toward its source exposure, preserving hue, highlights and the scene. */
export function productExposureGamma(rgb: Buffer, reference: Buffer, alpha: Buffer, sourceAlpha: Buffer, guard: Buffer): number {
  const gammas: number[] = [];
  for (let i = 0; i < alpha.length; i += 4) {
    if (alpha[i] < 250 || sourceAlpha[i] < 250 || guard[i] >= 16) continue;
    const source = luminance(reference, i) / 255, current = luminance(rgb, i) / 255;
    if (source < .03 || source > .7 || current < .02 || current > .85) continue;
    gammas.push(Math.log(source * .95) / Math.log(current));
  }
  if (gammas.length < 16) return 1;
  gammas.sort((a, b) => a - b);
  return Math.max(.8, Math.min(1, gammas[Math.floor(gammas.length / 2)]));
}

export function applyProductExposure(rgb: Buffer, alpha: Buffer, gamma: number): Buffer {
  gamma = Math.max(.8, Math.min(1, gamma));
  const out = Buffer.from(rgb);
  for (let i = 0; i < alpha.length; i++) {
    if (!alpha[i]) continue;
    const y = luminance(rgb, i) / 255;
    if (y <= 0) continue;
    const peak = Math.max(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]);
    const gain = Math.min(Math.pow(y, gamma) / y, 255 / peak), a = alpha[i] / 255;
    for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(rgb[i * 3 + c] * (1 + (gain - 1) * a));
  }
  return out;
}

export function matchProductExposure(rgb: Buffer, reference: Buffer, alpha: Buffer, sourceAlpha: Buffer, guard: Buffer): Buffer {
  return applyProductExposure(rgb, alpha, productExposureGamma(rgb, reference, alpha, sourceAlpha, guard));
}

/** New concepts have no source artwork to restore. Only lift very dark product midtones gently. */
export function conceptExposureGamma(rgb: Buffer, alpha: Buffer): number {
  const samples: number[] = [];
  for (let i = 0; i < alpha.length; i += 4) if (alpha[i] >= 250) samples.push(luminance(rgb, i) / 255);
  if (samples.length < 16) return 1;
  samples.sort((a, b) => a - b);
  const median = samples[Math.floor(samples.length / 2)];
  return median > .02 && median < .16 ? Math.max(.9, Math.log(.16) / Math.log(median)) : 1;
}
