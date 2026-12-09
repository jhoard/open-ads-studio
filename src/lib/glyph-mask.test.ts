import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_MASK_BOXES, buildGlyphMask, parseBoxes } from "./glyph-mask";

const W = 40, H = 20;

/** A light label (200) with one dark glyph block (40) at x 10-14, y 6-12, and a dark product edge at x 30+. */
function label(): Float32Array {
  const luma = new Float32Array(W * H).fill(200);
  for (let y = 6; y <= 12; y++) for (let x = 10; x <= 14; x++) luma[y * W + x] = 40;
  for (let y = 0; y < H; y++) for (let x = 30; x < W; x++) luma[y * W + x] = 20;
  return luma;
}

const on = (mask: Uint8Array, x: number, y: number): boolean => mask[y * W + x] === 255;

test("marks glyph pixels that differ from the box's own background, plus a one-pixel edge", () => {
  const mask = buildGlyphMask(label(), null, W, H, [{ x: 0.1, y: 0.1, width: 0.5, height: 0.8 }], 40);
  assert.ok(on(mask, 12, 9), "glyph center");
  assert.ok(on(mask, 9, 9), "anti-aliased edge");
  assert.ok(!on(mask, 7, 9), "background stays clear");
});

test("nothing outside the boxes is protected, even high-contrast pixels", () => {
  const mask = buildGlyphMask(label(), null, W, H, [{ x: 0.1, y: 0.1, width: 0.5, height: 0.8 }], 40);
  assert.ok(!on(mask, 35, 5), "dark edge outside the box");
});

test("a higher threshold drops faint lettering; the alpha keeps the mask on the product", () => {
  const luma = label();
  for (let y = 3; y <= 9; y++) luma[y * W + 20] = 170; // faint stroke, 30 below the background
  const box = [{ x: 0.1, y: 0.1, width: 0.5, height: 0.8 }];
  assert.ok(on(buildGlyphMask(luma, null, W, H, box, 20), 20, 3));
  assert.ok(!on(buildGlyphMask(luma, null, W, H, box, 40), 20, 3));
  const alpha = new Uint8Array(W * H).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < 13; x++) alpha[y * W + x] = 0;
  const masked = buildGlyphMask(luma, alpha, W, H, box, 40);
  assert.ok(!on(masked, 11, 9) && on(masked, 14, 9));
});

test("one label box detects both ink polarities without copying a broad foil band or highlights", () => {
  const width = 200, height = 160;
  const luma = new Float32Array(width * height).fill(30);
  for (let y = 90; y <= 130; y++) for (let x = 0; x < width; x++) luma[y * width + x] = 200;
  for (let y = 35; y <= 60; y++) for (let x = 45; x <= 50; x++) luma[y * width + x] = 230;
  for (let y = 100; y <= 120; y++) for (let x = 70; x <= 75; x++) luma[y * width + x] = 20;
  for (let y = 25; y <= 70; y++) for (let x = 130; x <= 180; x++) luma[y * width + x] += 70 * Math.exp(-((x - 155) ** 2 + (y - 48) ** 2) / 400);
  const mask = buildGlyphMask(luma, null, width, height, [{ x: .05, y: .05, width: .9, height: .9 }], 30);
  const value = (x: number, y: number) => mask[y * width + x];
  assert.equal(value(47, 45), 255, "light lettering on dark material");
  assert.equal(value(72, 110), 255, "dark lettering on foil");
  assert.equal(value(110, 110), 0, "blank foil is not lettering");
  assert.equal(value(110, 90), 0, "material boundary is not lettering");
  assert.equal(value(155, 48), 0, "broad lighting highlight is not lettering");
});

test("weak isolated texture is rejected but strong punctuation is kept", () => {
  const luma = new Float32Array(80 * 60).fill(60);
  luma[20 * 80 + 20] = 90;
  luma[20 * 80 + 50] = 240;
  const mask = buildGlyphMask(luma, null, 80, 60, [{ x: .1, y: .1, width: .8, height: .8 }], 20);
  assert.equal(mask[20 * 80 + 20], 0);
  assert.equal(mask[20 * 80 + 50], 255);
});

test("local background estimation includes context outside the selection box", () => {
  const width = 200, height = 160;
  const luma = new Float32Array(width * height).fill(40);
  // The left selection edge cuts through a narrow printed stroke. Cropping the input
  // at that edge would make it look like a broad material field and lose the letter.
  for (let y = 60; y < 90; y++) for (let x = 39; x < 45; x++) luma[y * width + x] = 230;
  const mask = buildGlyphMask(luma, null, width, height, [{ x: .2, y: .25, width: .6, height: .6 }], 30);
  assert.equal(mask[75 * width + 42], 255, "visible part of the stroke is protected");
  assert.equal(mask[75 * width + 50], 0, "surrounding material remains clear");
  assert.equal(mask[75 * width + 38], 0, "context is not selected outside the box");
});

test("detached reflection fragments stay clear while print groups and explicitly boxed marks survive", () => {
  const width = 200, height = 160;
  const luma = new Float32Array(width * height).fill(40);
  for (let y = 50; y < 65; y++) for (const x of [35, 36, 41, 42]) luma[y * width + x] = 230;
  luma[60 * width + 48] = 230; // punctuation beside the lettering
  for (let y = 30; y < 33; y++) for (let x = 150; x < 153; x++) luma[y * width + x] = 230;
  const mask = buildGlyphMask(luma, null, width, height, [{ x: .1, y: .1, width: .8, height: .8 }], 30);
  assert.equal(mask[55 * width + 35], 255);
  assert.equal(mask[60 * width + 48], 255, "punctuation belongs to the print group");
  assert.equal(mask[31 * width + 151], 0, "small detached material fragment stays clear");
  const explicit = buildGlyphMask(luma, null, width, height, [{ x: .7, y: .1, width: .15, height: .2 }], 30);
  assert.equal(explicit[31 * width + 151], 255, "a visitor can deliberately protect a small isolated mark with its own box");
});

test("anti-alias growth never paints outside the product cutout", () => {
  const luma = label();
  const alpha = new Uint8Array(W * H).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < 13; x++) alpha[y * W + x] = 0;
  const mask = buildGlyphMask(luma, alpha, W, H, [{ x: .1, y: .1, width: .5, height: .8 }], 40);
  assert.ok(mask.every((value, i) => !value || alpha[i] >= 128));
});

test("parseBoxes rejects out-of-range, overflowing and too many boxes", () => {
  assert.deepEqual(parseBoxes([{ x: 0.1, y: 0.2, width: 0.3, height: 0.4 }]), [{ x: 0.1, y: 0.2, width: 0.3, height: 0.4 }]);
  assert.equal(parseBoxes([]), null);
  assert.equal(parseBoxes([{ x: 0.8, y: 0, width: 0.3, height: 0.1 }]), null);
  assert.equal(parseBoxes([{ x: -0.1, y: 0, width: 0.3, height: 0.1 }]), null);
  assert.equal(parseBoxes([{ x: "0", y: 0, width: 0.3, height: 0.1 }]), null);
  assert.equal(parseBoxes(Array.from({ length: MAX_MASK_BOXES + 1 }, () => ({ x: 0, y: 0, width: 0.1, height: 0.1 }))), null);
});
