import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_KIT_DIRECTIONS, directionsForProduct, fitsProduct, kitWithDirection, parseProductType, stagingOf } from "./scene-staging";
import type { SceneDirection } from "./types";

const direction = (id: string, staging?: SceneDirection["staging"]): SceneDirection => ({ id, label: id, surface: "a surface", props: "props", light: "light", ...(staging ? { staging } : {}) });

const slate = direction("slate-beam");
const hanger = direction("plaster-hanger", "hanging");
const flatLay = direction("concrete-flat-lay", "flat");

test("a direction without staging is a standing set", () => {
  assert.equal(stagingOf(slate), "standing");
  assert.equal(stagingOf(hanger), "hanging");
});

test("packaging fits standing sets and apparel fits hanging or flat sets", () => {
  assert.equal(fitsProduct(slate, "packaging"), true);
  assert.equal(fitsProduct(hanger, "packaging"), false);
  assert.equal(fitsProduct(hanger, "apparel"), true);
  assert.equal(fitsProduct(flatLay, "apparel"), true);
  assert.equal(fitsProduct(slate, "apparel"), false);
});

test("the kit's matching directions come first", () => {
  assert.deepEqual(directionsForProduct([slate, hanger], [slate, hanger, flatLay], "apparel").map((entry) => entry.id), ["plaster-hanger"]);
});

test("when the kit has none for the product, the catalog's matching directions are offered", () => {
  assert.deepEqual(directionsForProduct([slate], [slate, hanger, flatLay], "apparel").map((entry) => entry.id), ["plaster-hanger", "concrete-flat-lay"]);
});

test("a direction missing from the kit is added so the server can find it, without changing the original", () => {
  const kit = [slate];
  assert.deepEqual(kitWithDirection(kit, hanger).map((entry) => entry.id), ["slate-beam", "plaster-hanger"]);
  assert.equal(kit.length, 1);
});

test("a direction already in the kit is not added twice", () => {
  assert.equal(kitWithDirection([slate, hanger], hanger).length, 2);
});

test("a full kit drops its last direction to make room, staying within the limit", () => {
  const full = Array.from({ length: MAX_KIT_DIRECTIONS }, (_, index) => direction(`d-${index}`));
  const next = kitWithDirection(full, hanger);
  assert.equal(next.length, MAX_KIT_DIRECTIONS);
  assert.equal(next.at(-1)?.id, "plaster-hanger");
});

test("product type input is validated, defaulting to packaging", () => {
  assert.equal(parseProductType("apparel"), "apparel");
  assert.equal(parseProductType("packaging"), "packaging");
  assert.equal(parseProductType("shoes"), "packaging");
  assert.equal(parseProductType(null), "packaging");
});
