import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_PACKAGING_BRIEF, type PackagingConceptView } from "./packaging";
import { packagingCollections } from "./packaging-workspace";

function concept(id: string, direction: PackagingConceptView["direction"], createdAt: string, revision = 0): PackagingConceptView {
  return { id, direction, createdAt, revision, parentId: revision ? "original" : null, feedback: "", submissionError: null, job: null, brief: { ...EMPTY_PACKAGING_BRIEF, brandName: "Tauvel", productName: "Daily coffee", description: "A daily coffee carton", palette: ["#1f3a2e"] } };
}

test("a revision replaces its direction in comparison without hiding older versions", () => {
  const original = concept("original", "essential", "2026-12-01T00:00:00Z");
  const revision = concept("revision", "essential", "2026-12-02T00:00:00Z", 1);
  const expressive = concept("expressive", "expressive", "2026-12-01T00:00:01Z");
  const material = concept("material", "material", "2026-12-01T00:00:02Z");
  const [group] = packagingCollections([material, original, expressive, revision]);
  assert.deepEqual(group.directions.map(c => c.id), ["revision", "expressive", "material"]);
  assert.equal(group.concepts.length, 4);
  assert.equal(group.concepts.find(c => c.id === "original"), original);
});

test("different saved requirements for the same product stay in separate collections", () => {
  const first = concept("first", "essential", "2026-12-01T00:00:00Z");
  const second = concept("second", "essential", "2026-12-02T00:00:00Z");
  second.brief = { ...second.brief, constraints: "No foil finishes" };
  const groups = packagingCollections([first, second]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].brief.constraints, "No foil finishes");
  assert.equal(groups[1].brief.constraints, "");
});

test("a partial set and an empty workspace do not invent missing directions", () => {
  assert.deepEqual(packagingCollections([]), []);
  assert.equal(packagingCollections([concept("one", "material", "2026-12-01T00:00:00Z")])[0].directions.length, 1);
});
