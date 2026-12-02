import assert from "node:assert/strict";
import { test } from "node:test";
import { countProductRegions, countProductViews } from "./product-views";

const WIDTH = 100;
const HEIGHT = 60;

/** An alpha mask with opaque rectangles, as the background-removal cutout returns it. */
function mask(rects: { x: number; y: number; width: number; height: number }[]): Uint8Array {
  const alpha = new Uint8Array(WIDTH * HEIGHT);
  for (const rect of rects) {
    for (let y = rect.y; y < rect.y + rect.height; y++) {
      for (let x = rect.x; x < rect.x + rect.width; x++) alpha[y * WIDTH + x] = 255;
    }
  }
  return alpha;
}

test("one product counts as one region", () => {
  assert.equal(countProductRegions(mask([{ x: 30, y: 10, width: 40, height: 40 }]), WIDTH, HEIGHT), 1);
});

test("front and back side by side count as two regions", () => {
  const sideBySide = mask([{ x: 5, y: 10, width: 40, height: 40 }, { x: 55, y: 10, width: 40, height: 40 }]);
  assert.equal(countProductRegions(sideBySide, WIDTH, HEIGHT), 2);
});

test("small specks next to the product are ignored", () => {
  const withSpecks = mask([{ x: 30, y: 10, width: 40, height: 40 }, { x: 2, y: 2, width: 3, height: 3 }, { x: 90, y: 50, width: 4, height: 4 }]);
  assert.equal(countProductRegions(withSpecks, WIDTH, HEIGHT), 1);
});

test("a detached part much smaller than the product is ignored", () => {
  // A shirt tag or bottle cap the cutout separated: well under a quarter of the main shape.
  const withPart = mask([{ x: 20, y: 5, width: 50, height: 50 }, { x: 80, y: 20, width: 10, height: 10 }]);
  assert.equal(countProductRegions(withPart, WIDTH, HEIGHT), 1);
});

test("diagonal pixels do not join two shapes", () => {
  const touchingCorners = mask([{ x: 10, y: 10, width: 20, height: 20 }, { x: 30, y: 30, width: 20, height: 20 }]);
  assert.equal(countProductRegions(touchingCorners, WIDTH, HEIGHT), 2);
});

test("an empty cutout has no regions", () => {
  assert.equal(countProductRegions(new Uint8Array(WIDTH * HEIGHT), WIDTH, HEIGHT), 0);
});

// A T-shirt silhouette: a tall body with short sleeves at the shoulders.
const shirt = (x: number) => [{ x: x + 8, y: 8, width: 24, height: 48 }, { x, y: 8, width: 40, height: 12 }];

test("two overlapping shirts side by side count as two views", () => {
  // The sleeves overlap, so the cutout is one connected shape with two bodies.
  const overlapping = mask([...shirt(10), ...shirt(46)]);
  assert.equal(countProductRegions(overlapping, WIDTH, HEIGHT), 1);
  assert.equal(countProductViews(overlapping, WIDTH, HEIGHT), 2);
});

test("one shirt with sleeves counts as one view", () => {
  assert.equal(countProductViews(mask(shirt(30)), WIDTH, HEIGHT), 1);
});

test("a bottle with a narrow neck counts as one view", () => {
  const bottle = mask([{ x: 45, y: 5, width: 10, height: 15 }, { x: 35, y: 20, width: 30, height: 38 }]);
  assert.equal(countProductViews(bottle, WIDTH, HEIGHT), 1);
});

test("two separate products count as two views", () => {
  const apart = mask([{ x: 5, y: 10, width: 40, height: 40 }, { x: 55, y: 10, width: 40, height: 40 }]);
  assert.equal(countProductViews(apart, WIDTH, HEIGHT), 2);
});
