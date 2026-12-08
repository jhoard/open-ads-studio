import { createHash } from "node:crypto";
import { PACKAGING_DIRECTIONS, isPackagingId, packagingPrompt, readPackagingBrief, type PackagingBrief, type PackagingConcept, type PackagingConceptView, type PackagingDirection } from "@/lib/packaging";
import { createJob, findJob, localOutput, toView } from "./jobs";
import { consumeRun } from "./limits";
import { queueJob } from "./processing";
import { store, localFile } from "./store";
import type { Visitor } from "./visitor";

export interface StoredPackagingConcept extends PackagingConcept { visitor: Visitor; charged: boolean; workerRunId?: string; lastAttemptAt?: string }
const prefix = (visitor: string) => `packaging-concepts/${visitor}/`;
const key = (visitor: string, id: string) => `${prefix(visitor)}${id}.json`;
export const referenceKey = (visitor: string, id: string) => `packaging-references/${visitor}/${id}.png`;
export function packagingId(visitor: string, requestKey: string): string {
  const hex = createHash("sha256").update(`packaging:${visitor}:${requestKey}`).digest("hex").slice(0, 32);
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20)}`;
}
export async function loadPackaging(visitor: string, id: string): Promise<StoredPackagingConcept | null> {
  if (!isPackagingId(id)) return null;
  return (await store().readJson<StoredPackagingConcept>(key(visitor, id)))?.value ?? null;
}
export async function updatePackaging(visitor: string, id: string, update: Partial<StoredPackagingConcept>): Promise<StoredPackagingConcept> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const saved = await store().readJson<StoredPackagingConcept>(key(visitor, id));
    if (!saved) throw new Error("Unknown packaging concept.");
    const next = { ...saved.value, ...update };
    if (await store().writeJson(key(visitor, id), next, { ifMatch: saved.etag })) return next;
  }
  throw new Error("Could not save packaging progress.");
}
export async function toPackagingView(concept: StoredPackagingConcept): Promise<PackagingConceptView> {
  const job = await findJob(concept.id);
  const overdue = !job && Date.now() - Date.parse(concept.lastAttemptAt ?? concept.createdAt) > 5 * 60 * 1000;
  return { id: concept.id, brief: concept.brief, direction: concept.direction, parentId: concept.parentId, feedback: concept.feedback, revision: concept.revision, createdAt: concept.createdAt, submissionError: concept.submissionError || (overdue ? "Submission has not been confirmed. Resume this concept to check the same request." : null), job: job ? toView(job) : null };
}
export async function listPackaging(visitor: string): Promise<PackagingConceptView[]> {
  const records = await Promise.all((await store().listNames(prefix(visitor))).map(name => store().readJson<StoredPackagingConcept>(name)));
  return Promise.all(records.flatMap(record => record ? [record.value] : []).sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0,60).map(toPackagingView));
}
export interface PackagingInput { requestKey: string; brief?: unknown; direction?: unknown; parentId?: unknown; feedback?: unknown }
export async function admitPackaging(visitor: Visitor, input: PackagingInput): Promise<StoredPackagingConcept> {
  if (!isPackagingId(input.requestKey)) throw new Error("Invalid request key. Refresh and try again.");
  const id = packagingId(visitor.id, input.requestKey);
  const existing = await loadPackaging(visitor.id, id);
  if (existing) return existing;
  let brief: PackagingBrief;
  let direction: PackagingDirection;
  let parentId: string | null = null;
  let feedback = "";
  let revision = 0;
  if (input.parentId !== undefined && input.parentId !== null) {
    if (!isPackagingId(input.parentId)) throw new Error("Select a finished packaging concept.");
    const parent = await loadPackaging(visitor.id, input.parentId);
    const job = parent ? await findJob(parent.id) : null;
    if (!parent || job?.status !== "succeeded" || !job.outputFile) throw new Error("Select a finished concept from your workspace.");
    if (typeof input.feedback !== "string" || !input.feedback.trim() || input.feedback.length > 2000) throw new Error("Describe your changes in 2,000 characters or less.");
    brief = parent.brief; direction = parent.direction; parentId = parent.id; revision = parent.revision + 1; feedback = input.feedback.trim();
  } else {
    brief = readPackagingBrief(input.brief);
    const selected = PACKAGING_DIRECTIONS.find(d => d.id === input.direction);
    if (!selected) throw new Error("Choose a packaging direction.");
    direction = selected.id;
    if (brief.referenceId && !(await store().readFile(referenceKey(visitor.id, brief.referenceId)))) throw new Error("That reference image is not in your workspace.");
  }
  const concept: StoredPackagingConcept = { id, visitor, brief, direction, parentId, feedback, revision, charged: false, createdAt: new Date().toISOString(), submissionError: null };
  await store().createJson(key(visitor.id, id), concept);
  return (await loadPackaging(visitor.id, id))!;
}

/** Called by the durable worker. A repeated admission or lost HTTP reply keeps the same provider spend key. */
export async function submitPackaging(visitor: string, id: string): Promise<void> {
  let concept = await loadPackaging(visitor, id);
  if (!concept) return;
  const existing = await findJob(id);
  if (existing) { await queueJob(existing); return; }
  if (!concept.charged) {
    const allowance = await consumeRun("scene", concept.visitor);
    if (!allowance.ok) {
      await updatePackaging(visitor, id, { submissionError: allowance.reason === "global" ? "Today's shared image budget is used up. Resume tomorrow." : "You have used today's image runs. Resume tomorrow." });
      return;
    }
    concept = await updatePackaging(visitor, id, { charged: true, submissionError: null });
  }
  let imagePath = "";
  if (concept.parentId) {
    const parent = await loadPackaging(visitor, concept.parentId);
    const job = parent ? await findJob(parent.id) : null;
    if (!job?.outputFile || job.status !== "succeeded") throw new Error("The selected source concept is unavailable.");
    imagePath = await localOutput(job.outputFile);
  } else if (concept.brief.referenceId) imagePath = await localFile(referenceKey(visitor, concept.brief.referenceId));
  const direction = PACKAGING_DIRECTIONS.find(d => d.id === concept.direction)!;
  const seed = parseInt(createHash("sha256").update(id).digest("hex").slice(0,7),16);
  const job = await createJob({ id, idempotencyKey: id, runId: id, label: `${concept.brief.productName}: ${direction.name}${concept.revision ? `, revision ${concept.revision}` : ""}`, stage: imagePath ? "packaging-edit" : "packaging-concept", visitor, params: { imagePath, aspect: "3:4", prompt: packagingPrompt(concept), seed, quality: "full" } });
  await updatePackaging(visitor, id, { submissionError: null });
  await queueJob(job);
}
