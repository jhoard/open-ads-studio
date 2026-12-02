import { NextResponse } from "next/server";
import { matchCode } from "@/lib/server/invite-codes";
import { grantAccess, inviteCodes } from "@/lib/server/invites";
import { consumeInviteAttempt } from "@/lib/server/limits";
import { currentVisitor } from "@/lib/server/visitor";
import type { ApiError } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CODE_LENGTH = 64;

/** Check an invite code and, when it matches, unlock live generation in this browser. */
export async function POST(request: Request): Promise<NextResponse<{ ok: true } | ApiError>> {
  let code: unknown;
  try {
    code = ((await request.json()) as { code?: unknown })?.code;
  } catch {
    return NextResponse.json({ error: "Expected a JSON body." }, { status: 400 });
  }
  if (typeof code !== "string" || !code.trim() || code.length > MAX_CODE_LENGTH) return NextResponse.json({ error: "Enter your invite code." }, { status: 400 });

  const visitor = await currentVisitor();
  if (!(await consumeInviteAttempt(visitor))) return NextResponse.json({ error: "Too many tries today. Try again tomorrow." }, { status: 429 });
  const match = matchCode(code, inviteCodes());
  if (!match) return NextResponse.json({ error: "That code isn't valid. Check it and try again." }, { status: 403 });
  await grantAccess(match);
  return NextResponse.json({ ok: true });
}
