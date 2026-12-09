import { NextResponse } from "next/server";
import { isPackagingId } from "@/lib/packaging";
import { accessReason, blockingReason, liveStatus } from "@/lib/server/live";
import { admitPackaging, listPackaging, loadPackaging, toPackagingView, type PackagingInput } from "@/lib/server/packaging";
import { queuePackaging } from "@/lib/server/packaging-queue";
import { findJob, describeError } from "@/lib/server/jobs";
import { queueJob } from "@/lib/server/processing";
import { currentVisitor } from "@/lib/server/visitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET() {
  try {
    const visitor = await currentVisitor();
    return NextResponse.json({ concepts: await listPackaging(visitor.id), live: await liveStatus(visitor) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const { status, ...body } = describeError(error);
    return NextResponse.json(body, { status });
  }
}
export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (raw.length > 50000) return NextResponse.json({ error: "This brief is too large. Keep it under 24,000 characters." }, { status: 413 });
    let input: PackagingInput & { resumeId?: unknown };
    try { input = JSON.parse(raw); if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error(); }
    catch { return NextResponse.json({ error: "Expected a packaging request." }, { status: 400 }); }
    const visitor = await currentVisitor();
    const blocked = blockingReason() ?? await accessReason();
    if (blocked) return NextResponse.json({ error: blocked === "invite-required" ? "Enter your invite code to generate packaging concepts." : "Live generation is unavailable on this deployment. Your brief can still be edited and saved." }, { status: blocked === "invite-required" ? 403 : 503 });
    if (input.resumeId !== undefined) {
      const concept = isPackagingId(input.resumeId) ? await loadPackaging(visitor.id, input.resumeId) : null;
      if (!concept) return NextResponse.json({ error: "Unknown packaging concept." }, { status: 404 });
      const job = await findJob(concept.id);
      if (job) await queueJob(job); else await queuePackaging(concept);
      return NextResponse.json(await toPackagingView((await loadPackaging(visitor.id, concept.id))!));
    }
    let concept;
    try { concept = await admitPackaging(visitor, input); }
    catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Review the packaging brief." }, { status: 422 }); }
    await queuePackaging(concept);
    return NextResponse.json(await toPackagingView((await loadPackaging(visitor.id, concept.id))!), { status: 202 });
  } catch (error) {
    const { status, ...body } = describeError(error);
    return NextResponse.json(body, { status });
  }
}
