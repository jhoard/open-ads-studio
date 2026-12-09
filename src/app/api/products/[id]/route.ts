import { NextResponse } from "next/server";
import { describeError } from "@/lib/server/jobs";
import { ensureCurrentCutout, ensureCurrentMask, loadUpload, toProductView } from "@/lib/server/products";
import { queueUpload } from "@/lib/server/processing";
import { currentVisitor } from "@/lib/server/visitor";
import type { UploadedProductView } from "@/lib/studio";
import type { ApiError } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
type Context = { params: Promise<{ id: string }> };

async function respond(context: Context, resume: boolean): Promise<NextResponse<UploadedProductView | ApiError>> {
  try {
    const { id } = await context.params;
    const product = await loadUpload(id, (await currentVisitor()).id);
    if (!product) return NextResponse.json({ error: "That product is not in your workspace." }, { status: 404 });
    let next = resume || (!product.processing?.runId && product.processing?.state !== "paused") ? await queueUpload(product) : product;
    if (next.status === "ready") next = next.protectedShare === null ? await ensureCurrentCutout(next) : await ensureCurrentMask(next);
    return NextResponse.json(toProductView(next), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const { status, ...rest } = describeError(error);
    return NextResponse.json(rest, { status });
  }
}
export async function GET(_request: Request, context: Context) { return respond(context, false); }
export async function POST(_request: Request, context: Context) { return respond(context, true); }
