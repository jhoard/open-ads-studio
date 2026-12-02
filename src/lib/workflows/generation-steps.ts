import { findJob, syncJob, updateJob } from "@/lib/server/jobs";
import { loadUpload, syncUpload, updateUploadProcessing } from "@/lib/server/products";
import { TERMINAL_STATUSES } from "@/lib/types";

export async function advanceGeneration(id: string, kind: "job" | "upload", visitor: string): Promise<boolean> {
  "use step";
  console.log("advancing generation", kind, id);
  if (kind === "upload") {
    const product = await loadUpload(id, visitor);
    if (!product || product.status !== "cutting") return true;
    return (await syncUpload(product)).status !== "cutting";
  }
  const record = await findJob(id);
  if (!record || TERMINAL_STATUSES.includes(record.status)) return true;
  return TERMINAL_STATUSES.includes((await syncJob(record)).status);
}

export async function pauseGeneration(id: string, kind: "job" | "upload", visitor: string, message: string): Promise<void> {
  "use step";
  console.warn("generation worker paused", kind, id);
  const processing = { state: "paused" as const, message };
  if (kind === "upload") {
    await updateUploadProcessing(id, visitor, processing);
  } else {
    const record = await findJob(id);
    if (record && !TERMINAL_STATUSES.includes(record.status)) await updateJob(id, { processing });
  }
}
