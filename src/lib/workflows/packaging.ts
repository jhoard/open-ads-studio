import { submitPackaging, updatePackaging } from "@/lib/server/packaging";

async function submitConcept(visitor: string, id: string) {
  "use step";
  console.log("submitting packaging concept", id);
  try { await submitPackaging(visitor, id); }
  catch {
    // Cloud rejects an idempotency-key reuse rather than returning the original job.
    // Keep this exact key on recovery, including an uncertain submission outcome.
    console.error("packaging submission could not be confirmed", id);
    await updatePackaging(visitor, id, { submissionError: "We could not confirm submission. Resume this concept to check again with the same request. If it remains unavailable, contact the studio owner before creating another." });
  }
}
export async function generatePackagingConcept(visitor: string, id: string) {
  "use workflow";
  await submitConcept(visitor, id);
}
