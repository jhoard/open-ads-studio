// Detects a photo that shows the product more than once (front and back side by side, or two items).
// The label restoration fits one product shape onto one render, so a second view squeezes two designs onto one product.

/** Alpha at or above this counts as product, matching the cutout coverage check. */
const ALPHA_ON = 128;
/** Regions smaller than this share of the image are specks or stray background, not a view. */
const MIN_IMAGE_SHARE = 0.005;
/** A second region must be at least this share of the largest one to count as another view, so detached tags or caps do not. */
const MIN_LARGEST_SHARE = 0.25;

/** Areas of the 4-connected opaque regions in an alpha mask. */
function regionAreas(alpha: Uint8Array, width: number, height: number): number[] {
  const seen = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  const areas: number[] = [];
  for (let start = 0; start < alpha.length; start++) {
    if (seen[start] || alpha[start] < ALPHA_ON) continue;
    seen[start] = 1;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const neighbors = [x > 0 ? index - 1 : -1, x < width - 1 ? index + 1 : -1, index - width, index + width];
      for (const next of neighbors) {
        if (next < 0 || next >= alpha.length || seen[next] || alpha[next] < ALPHA_ON) continue;
        seen[next] = 1;
        queue[tail++] = next;
      }
    }
    areas.push(tail);
  }
  return areas;
}

/** A column this share of the tallest one or higher is part of a product body. */
const BODY_SHARE = 0.6;
/** The dip between two bodies must fall to this share of the shorter body, as overlapping sleeves do. */
const VALLEY_SHARE = 0.5;
/** A body narrower than this share of the silhouette is a spike (a cap, a hanger hook), not a view. */
const MIN_BODY_WIDTH_SHARE = 0.08;
/** Column heights are averaged over this share of the width so ragged edges do not split a body. */
const SMOOTH_SHARE = 0.02;

/** Opaque pixels per column, lightly smoothed. */
function columnProfile(alpha: Uint8Array, width: number, height: number): number[] {
  const counts = Array.from({ length: width }, (_, x) => {
    let on = 0;
    for (let y = 0; y < height; y++) if (alpha[y * width + x] >= ALPHA_ON) on++;
    return on;
  });
  const radius = Math.max(0, Math.round((width * SMOOTH_SHARE) / 2));
  return counts.map((_, x) => {
    const from = Math.max(0, x - radius);
    const to = Math.min(width - 1, x + radius);
    let sum = 0;
    for (let i = from; i <= to; i++) sum += counts[i];
    return sum / (to - from + 1);
  });
}

interface Body {
  start: number;
  end: number;
  peak: number;
}

/** Side-by-side bodies in one silhouette: tall stretches separated by a deep dip. Catches views that overlap. */
function bodiesInProfile(profile: number[]): number {
  const tallest = Math.max(...profile);
  if (tallest === 0) return 0;
  const occupied = profile.filter((value) => value > 0).length;
  const bodies: Body[] = [];
  profile.forEach((value, x) => {
    if (value < tallest * BODY_SHARE) return;
    const last = bodies.at(-1);
    if (last && last.end === x - 1) bodies[bodies.length - 1] = { ...last, end: x, peak: Math.max(last.peak, value) };
    else bodies.push({ start: x, end: x, peak: value });
  });
  const wide = bodies.filter((body) => body.end - body.start + 1 >= occupied * MIN_BODY_WIDTH_SHARE);
  if (wide.length === 0) return 1;
  let count = 1;
  for (let i = 1; i < wide.length; i++) {
    const dip = Math.min(...profile.slice(wide[i - 1].end + 1, wide[i].start));
    if (dip <= Math.min(wide[i - 1].peak, wide[i].peak) * VALLEY_SHARE) count++;
  }
  return count;
}

/** How many views of the product the cutout shows, counting separate shapes and bodies joined at an overlap. */
export function countProductViews(alpha: Uint8Array, width: number, height: number): number {
  const regions = countProductRegions(alpha, width, height);
  if (regions === 0) return 0;
  return Math.max(regions, bodiesInProfile(columnProfile(alpha, width, height)));
}

/** How many product-sized shapes the cutout holds. More than one means more than one view or item. */
export function countProductRegions(alpha: Uint8Array, width: number, height: number): number {
  const areas = regionAreas(alpha, width, height);
  if (areas.length === 0) return 0;
  const largest = Math.max(...areas);
  const minimum = Math.max(width * height * MIN_IMAGE_SHARE, largest * MIN_LARGEST_SHARE);
  return areas.filter((area) => area >= minimum).length;
}
