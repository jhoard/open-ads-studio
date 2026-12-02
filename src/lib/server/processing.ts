import { start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
import { processGeneration } from "@/lib/workflows/generation";
import { TERMINAL_STATUSES, type StageJob } from "@/lib/types";
import { findJob, updateJob } from "./jobs";
import { loadUpload, updateUploadProcessing, type UploadedProduct } from "./products";

/** Atomic start hooks prevent overlapping workers, including repeated Check status requests. */
async function enqueue(id: string, kind: "job" | "upload", visitor: string): Promise<string> {
  try {
    const run = await start(processGeneration, [id, kind, visitor], { experimental_hook: { token: `generation:${kind}:${id}` } });
    return run.runId;
  } catch (error) {
    if (!HookConflictError.is(error)) throw error;
    if (!error.conflictingRunId) throw error;
    return error.conflictingRunId;
  }
}

export async function queueJob(record: StageJob): Promise<StageJob> {
  if (TERMINAL_STATUSES.includes(record.status)) return record;
  try {
    // Save before enqueue. An uncertain start can safely be resumed with the same hook token.
    await updateJob(record.id, { processing: { state: "active", message: null } });
    const runId = await enqueue(record.id, "job", record.visitor ?? "");
    await updateJob(record.id, { processing: { runId, state: "active", message: null } });
    return (await findJob(record.id)) ?? record;
  } catch {
    console.error("could not enqueue generation", record.id);
    return updateJob(record.id, { processing: { state: "paused", message: "The generation was saved, but finishing could not start. Check status to resume this job." } });
  }
}

export async function queueUpload(product: UploadedProduct): Promise<UploadedProduct> {
  if (product.status !== "cutting") return product;
  try {
    await updateUploadProcessing(product.id, product.visitor, { state: "active", message: null });
    const runId = await enqueue(product.id, "upload", product.visitor);
    await updateUploadProcessing(product.id, product.visitor, { runId, state: "active", message: null });
    return (await loadUpload(product.id, product.visitor)) ?? product;
  } catch {
    console.error("could not enqueue product cutout", product.id);
    return updateUploadProcessing(product.id, product.visitor, { state: "paused", message: "Your upload was saved, but its status could not be checked. Check status to resume it." });
  }
}
