import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { NextResponse } from "next/server";
import { store } from "@/lib/server/store";
import { referenceKey } from "@/lib/server/packaging";
import { accessReason, blockingReason } from "@/lib/server/live";
import { consumeUpload } from "@/lib/server/limits";
import { currentVisitor } from "@/lib/server/visitor";

export const runtime = "nodejs";
export const maxDuration = 60;
const MAX_BYTES = 4 * 1024 * 1024;
export async function POST(request: Request) {
  try {
    const blocked = blockingReason() ?? await accessReason();
    if (blocked) return NextResponse.json({ error: "Unlock live generation before adding a reference image." }, { status: 403 });
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 65536) return NextResponse.json({ error: "Choose a reference under 4 MB." }, { status: 413 });
    const form = await request.formData();
    const file = form.get("image");
    if (!(file instanceof File) || !file.size || file.size > MAX_BYTES) return NextResponse.json({ error: "Choose a PNG, JPEG or WebP reference under 4 MB." }, { status: 422 });
    const data = Buffer.from(await file.arrayBuffer());
    const image = sharp(data, { limitInputPixels: 40_000_000 });
    const metadata = await image.metadata();
    if (!metadata.format || !["png","jpeg","webp"].includes(metadata.format) || !metadata.width || !metadata.height || Math.min(metadata.width,metadata.height) < 128) return NextResponse.json({ error: "Use a PNG, JPEG or WebP image at least 128 pixels on each side." }, { status: 422 });
    const visitor = await currentVisitor();
    if (!(await consumeUpload(visitor))) return NextResponse.json({ error: "You have used today's image uploads. Try again tomorrow." }, { status: 429 });
    const id = randomUUID();
    await store().putFile(referenceKey(visitor.id, id), await image.rotate().resize(1024,1024,{fit:"inside",withoutEnlargement:true}).png().toBuffer(), "image/png");
    return NextResponse.json({ id, url: `/api/packaging/reference/${id}` }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save that reference. Use a readable PNG, JPEG or WebP image." }, { status: 422 });
  }
}
