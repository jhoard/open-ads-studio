import { start } from "workflow/api";
import { HookConflictError } from "workflow/errors";
import { generatePackagingConcept } from "@/lib/workflows/packaging";
import { updatePackaging, type StoredPackagingConcept } from "./packaging";

export async function queuePackaging(concept: StoredPackagingConcept): Promise<void> {
  try {
    await updatePackaging(concept.visitor.id, concept.id, { submissionError: null, lastAttemptAt: new Date().toISOString() });
    const run = await start(generatePackagingConcept, [concept.visitor.id, concept.id], { experimental_hook: { token: `packaging-submit:${concept.id}` } });
    await updatePackaging(concept.visitor.id, concept.id, { workerRunId: run.runId });
  } catch (error) {
    if (HookConflictError.is(error)) return;
    console.error("packaging worker could not start", concept.id);
    await updatePackaging(concept.visitor.id, concept.id, { submissionError: "Your concept request was saved. Resume it to start generation." });
  }
}
