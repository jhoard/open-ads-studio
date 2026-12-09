import { isPackagingId } from "@/lib/packaging";
import { referenceKey } from "@/lib/server/packaging";
import { currentVisitor } from "@/lib/server/visitor";
import { store } from "@/lib/server/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{id:string}> }) {
  const {id} = await params;
  if (!isPackagingId(id)) return new Response("Not found",{status:404});
  const data = await store().readFile(referenceKey((await currentVisitor()).id,id));
  return data ? new Response(new Uint8Array(data),{headers:{"Content-Type":"image/png","Cache-Control":"private, max-age=3600"}}) : new Response("Not found",{status:404});
}
