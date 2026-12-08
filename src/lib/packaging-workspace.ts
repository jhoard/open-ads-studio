import { PACKAGING_DIRECTIONS, type PackagingBrief, type PackagingConceptView } from "./packaging";

export interface PackagingCollection {
  key: string;
  brief: PackagingBrief;
  concepts: PackagingConceptView[];
  directions: PackagingConceptView[];
}

/** A saved brief is the collection boundary; products with different inputs stay separate. */
export function packagingCollections(concepts: PackagingConceptView[]): PackagingCollection[] {
  const collections = new Map<string, PackagingCollection>();
  for (const concept of [...concepts].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.revision - a.revision)) {
    const key = JSON.stringify(concept.brief);
    let collection = collections.get(key);
    if (!collection) {
      collection = { key, brief: concept.brief, concepts: [], directions: [] };
      collections.set(key, collection);
    }
    collection.concepts.push(concept);
  }
  for (const collection of collections.values()) {
    collection.directions = PACKAGING_DIRECTIONS.flatMap(direction => {
      const latest = collection.concepts.find(concept => concept.direction === direction.id);
      return latest ? [latest] : [];
    });
  }
  return [...collections.values()];
}
