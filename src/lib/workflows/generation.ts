import { sleep } from "workflow";
import { advanceGeneration, pauseGeneration } from "./generation-steps";

/** The browser only reads progress. This run owns advancement until completion or a visible pause. */
export async function processGeneration(id: string, kind: "job" | "upload", visitor: string) {
  "use workflow";
  console.log("generation worker started", kind, id);
  try {
    for (let attempt = 0; attempt < 180; attempt++) {
      if (await advanceGeneration(id, kind, visitor)) {
        console.log("generation worker finished", kind, id);
        return;
      }
      await sleep("10s");
    }
    await pauseGeneration(id, kind, visitor, "Finishing took longer than expected. Check status to continue the existing job.");
  } catch {
    await pauseGeneration(id, kind, visitor, "We could not finish checking this job. Check status to resume it. Your existing generation will be reused.");
  }
}
