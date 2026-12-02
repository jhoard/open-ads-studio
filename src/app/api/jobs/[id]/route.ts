import { NextResponse } from "next/server";
import { describeError, findJob, toView } from "@/lib/server/jobs";
import { queueJob } from "@/lib/server/processing";
import { currentVisitor } from "@/lib/server/visitor";
import type { ApiError, JobView } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const UUID_PATTERN = /^[0-9a-f-]{36}$/i;

type Context = { params: Promise<{ id: string }> };

async function respond(context: Context, resume: boolean): Promise<NextResponse<JobView | ApiError>> {
  try {
    const { id } = await context.params;
    const record = UUID_PATTERN.test(id) ? await findJob(id) : null;
    if (!record || (record.visitor && record.visitor !== (await currentVisitor()).id)) return NextResponse.json({ error: "Unknown job." }, { status: 404 });
    // Legacy records get a worker on their first visit. Ordinary polling only reads state.
    const next = resume || (!record.processing?.runId && record.processing?.state !== "paused") ? await queueJob(record) : record;
    return NextResponse.json(toView(next), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const { status, ...body } = describeError(error);
    return NextResponse.json(body, { status });
  }
}

export async function GET(_request: Request, context: Context) { return respond(context, false); }
/** Resume collection/finishing of this exact job. Never submits another Scene. */
export async function POST(_request: Request, context: Context) { return respond(context, true); }
