import { createHash } from "node:crypto";
import { strToU8, zipSync } from "fflate";
import sharp from "sharp";
import { loadPackaging } from "@/lib/server/packaging";
import { findJob, readOutput } from "@/lib/server/jobs";
import { currentVisitor } from "@/lib/server/visitor";
import { packagingBriefMarkdown, packagingPrompt, PACKAGING_DIRECTIONS } from "@/lib/packaging";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(_request: Request, { params }: { params: Promise<{id:string}> }) {
  const { id } = await params;
  const concept = await loadPackaging((await currentVisitor()).id,id);
  const job = concept ? await findJob(id) : null;
  if (!concept || !job?.outputFile || job.status !== "succeeded") return new Response("That concept is not ready to export.",{status:404});
  const image = await readOutput(job.outputFile);
  if (!image) return new Response("The concept image is unavailable.",{status:404});
  const disclosure = "AI-generated packaging concept. For design review. Review typography, copy, dimensions and manufacturing requirements before production. This export is a concept image, not a print-ready dieline.";
  const provenance = { ai_generated: true, generator: "Open Ads Studio", purpose: "packaging concept", status: "concept for review", open_weights_only: true, models: ["Qwen-Image-Edit 2509", ...(job.extraFiles?.renderCutout ? ["BiRefNet-general"] : [])], workflow: `${job.stage}.json`, finishing: job.extraFiles?.renderCutout ? { version: 1, edges: "product matte", exposure: "bounded shadow lift", artwork: "generated concept preserved" } : null, seed: job.seed, generated_at: job.completedAt, exported_at: new Date().toISOString(), concept_id: id, parent_id: concept.parentId, revision: concept.revision, reference_image: concept.brief.referenceId !== null, brief_sha256: createHash("sha256").update(JSON.stringify(concept.brief)).digest("hex"), disclosure };
  const png = await sharp(image).withExifMerge({ IFD0: { ImageDescription: disclosure, Software: "Open Ads Studio" } }).png().toBuffer();
  const files = { "concept.png": png, "brief.md": strToU8(packagingBriefMarkdown(concept.brief)), "brief.json": strToU8(JSON.stringify(concept.brief,null,2)), "direction.json": strToU8(JSON.stringify({ ...PACKAGING_DIRECTIONS.find(d=>d.id===concept.direction), revision: concept.revision, requestedChanges: concept.feedback, parentId: concept.parentId },null,2)), "prompt.txt": strToU8(packagingPrompt(concept)), "provenance.json": strToU8(JSON.stringify(provenance,null,2)), "DISCLOSURE.txt": strToU8(disclosure) };
  const name = `${concept.brief.productName}-${concept.direction}-r${concept.revision}`.toLowerCase().replace(/[^a-z0-9-]+/g,"-").slice(0,100);
  return new Response(zipSync(files), { headers: {"Content-Type":"application/zip","Content-Disposition":`attachment; filename="${name || "packaging-concept"}.zip"`,"Cache-Control":"no-store"} });
}
