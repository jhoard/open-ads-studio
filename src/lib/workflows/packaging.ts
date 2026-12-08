import { describeError } from "@/lib/server/jobs";
import { submitPackaging, updatePackaging } from "@/lib/server/packaging";

async function submitConcept(visitor: string, id: string) {
  "use step";
  console.log("submitting packaging concept", id);
  try { await submitPackaging(visitor, id); }
  catch (error) {
    // Cloud rejects an idempotency-key reuse rather than returning the original job.
    // Keep this exact key on recovery, including an uncertain submission outcome.
    console.error("packaging submission could not be confirmed", id);
    const detail = describeError(error);
    await updatePackaging(visitor, id, { submissionError: [402,403,429].includes(detail.status) ? detail.error : "We could not confirm submission. Resume this concept to check again with the same request. If it remains unavailable, contact the studio owner before creating another." });
  }
}
export async function generatePackagingConcept(visitor: string, id: string) {
  "use workflow";
  await submitConcept(visitor, id);
}
