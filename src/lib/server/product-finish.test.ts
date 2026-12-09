import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanProductBoundary, isolatePrint, matchProductExposure } from "./product-finish";

const width = 96, height = 96, size = { width, height }, n = width * height;
const at = (x: number, y: number) => y * width + x;

test("source transparency removes a colored contour protrusion without touching distant product or scene pixels", () => {
  const rgb = Buffer.alloc(n * 3, 70), alpha = Buffer.alloc(n), source = Buffer.alloc(n);
  for (let y = 20; y < 80; y++) for (let x = 30; x < 70; x++) {
    const i = at(x, y); alpha[i] = source[i] = 255; rgb.fill(100, i * 3, i * 3 + 3);
  }
  const fringe = at(29, 45); alpha[fringe] = 255;
  rgb.set([255, 0, 0], fringe * 3);
  const result = cleanProductBoundary(rgb, alpha, size, source);
  assert.equal(result.alpha[fringe], 0);
  assert.deepEqual([...result.rgb.subarray(fringe * 3, fringe * 3 + 3)], [70, 70, 70]);
  assert.equal(result.rgb[at(45, 45) * 3], 100);
  assert.equal(result.rgb[at(5, 5) * 3], 70);
});

test("a displaced source contour cannot punch a hole in a rendered product", () => {
  const rgb = Buffer.alloc(n * 3, 70), alpha = Buffer.alloc(n), source = Buffer.alloc(n);
  for (let y = 20; y < 80; y++) for (let x = 30; x < 70; x++) alpha[at(x, y)] = 255;
  for (let y = 35; y < 80; y++) for (let x = 30; x < 70; x++) source[at(x, y)] = 255;
  assert.equal(cleanProductBoundary(rgb, alpha, size, source).alpha[at(45, 20)], 255);
});

test("a slightly shifted source edge erases the complete old contour using scene pixels", () => {
  const rgb = Buffer.alloc(n * 3, 210), alpha = Buffer.alloc(n), source = Buffer.alloc(n);
  for (let y = 20; y < 80; y++) for (let x = 20; x < 80; x++) {
    alpha[at(x, y)] = 255; rgb.fill(40, at(x, y) * 3, at(x, y) * 3 + 3);
    if (y >= 23) source[at(x, y)] = 255;
  }
  const result = cleanProductBoundary(rgb, alpha, size, source);
  for (let y = 20; y < 22; y++) {
    assert.equal(result.alpha[at(45, y)], 0);
    assert.deepEqual([...result.rgb.subarray(at(45, y) * 3, at(45, y) * 3 + 3)], [210, 210, 210]);
  }
  assert.equal(result.rgb[at(45, 45) * 3], 40);
  assert.equal(result.rgb[at(5, 5) * 3], 210);
});

test("product exposure can lift a dark face while the background and an already bright product remain unchanged", () => {
  const rgb = Buffer.alloc(n * 3, 30), reference = Buffer.alloc(n * 3, 50), alpha = Buffer.alloc(n), guard = Buffer.alloc(n);
  for (let y = 20; y < 80; y++) for (let x = 20; x < 80; x++) alpha[at(x, y)] = 255;
  const lifted = matchProductExposure(rgb, reference, alpha, alpha, guard);
  assert.ok(lifted[at(45, 45) * 3] > 40 && lifted[at(45, 45) * 3] <= 50);
  assert.equal(lifted[at(5, 5) * 3], 30);
  const bright = Buffer.alloc(n * 3, 180);
  assert.deepEqual(matchProductExposure(bright, reference, alpha, alpha, guard), bright);
});

test("print extraction removes source foil from antialiased ink edges instead of pasting a bright rim", () => {
  const rgb = Buffer.alloc(n * 3, 230), mask = Buffer.alloc(n);
  for (let y = 25; y < 70; y++) for (let x = 30; x <= 34; x++) {
    const i = at(x, y); mask[i] = 255; rgb.fill(x === 30 ? 125 : x === 34 ? 230 : 20, i * 3, i * 3 + 3);
  }
  const ink = isolatePrint(rgb, mask, size, 8);
  assert.equal(ink.alpha[at(31, 45)], 255);
  assert.equal(ink.color[at(31, 45) * 3], 20);
  assert.equal(ink.alpha[at(34, 45)], 0, "gold material in the grown mask is not ink");
  const a = ink.alpha[at(30, 45)] / 255;
  const composite = 190 * (1 - a) + ink.color[at(30, 45) * 3] * a;
  assert.ok(composite > 100 && composite < 112, "ink edge inherits the new foil brightness");
});
