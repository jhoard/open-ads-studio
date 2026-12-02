import type { SceneDirection, Staging } from "./types";

// Which scene directions suit which kind of product. Packaging stands on a surface;
// apparel hangs or lies flat, so a shirt is never placed on a plinth like a box.

export type ProductType = "packaging" | "apparel";
export const PRODUCT_TYPES: readonly ProductType[] = ["packaging", "apparel"];

/** The brand kit allows at most this many scene directions (see readBrand). */
export const MAX_KIT_DIRECTIONS = 8;

const STAGINGS: Record<ProductType, readonly Staging[]> = {
  packaging: ["standing"],
  apparel: ["hanging", "flat"],
};

export const stagingOf = (direction: SceneDirection): Staging => direction.staging ?? "standing";

export const fitsProduct = (direction: SceneDirection, type: ProductType): boolean => STAGINGS[type].includes(stagingOf(direction));

/** Untrusted form input to a product type; anything unknown is packaging, the original behavior. */
export const parseProductType = (value: unknown): ProductType => (value === "apparel" ? "apparel" : "packaging");

/** The kit's directions that suit the product, or the catalog's when the kit has none. */
export function directionsForProduct(kit: SceneDirection[], catalog: SceneDirection[], type: ProductType): SceneDirection[] {
  const fromKit = kit.filter((direction) => fitsProduct(direction, type));
  return fromKit.length > 0 ? fromKit : catalog.filter((direction) => fitsProduct(direction, type));
}

/** The kit with this direction in it, so the server finds the chosen direction. Never mutates the kit. */
export function kitWithDirection(kit: SceneDirection[], direction: SceneDirection): SceneDirection[] {
  if (kit.some((entry) => entry.id === direction.id)) return kit;
  const room = kit.length < MAX_KIT_DIRECTIONS ? kit : kit.slice(0, MAX_KIT_DIRECTIONS - 1);
  return [...room, direction];
}
