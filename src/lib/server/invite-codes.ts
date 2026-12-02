import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Invite codes: the pure parts, so they can be tested without a request. A code unlocks live generation
// for one browser through a signed cookie. The cookie holds a hash of the code, never the code, and is
// only valid while that code is still listed, so removing a code from the setting revokes it everywhere.

/** Shorter entries are ignored, so a typo in the setting cannot open the gate with a guessable code. */
export const MIN_CODE_LENGTH = 8;
const CODE_ID_LENGTH = 16;

const normalise = (value: string): string => value.trim().toUpperCase();

/** The INVITE_CODES setting: comma or newline separated. */
export function parseCodes(setting: string | undefined): string[] {
  return (setting ?? "")
    .split(/[,\n]/)
    .map(normalise)
    .filter((code) => code.length >= MIN_CODE_LENGTH);
}

function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** The listed code a visitor typed, or null. Compared in constant time per code. */
export function matchCode(input: string, codes: string[]): string | null {
  const typed = normalise(input);
  return codes.find((code) => sameText(code, typed)) ?? null;
}

const codeId = (code: string): string => createHash("sha256").update(code).digest("hex").slice(0, CODE_ID_LENGTH);
const signature = (id: string, secret: string): string => createHmac("sha256", secret).update(`invite:${id}`).digest("base64url");

/** The cookie value for a matched code. */
export function signAccess(code: string, secret: string): string {
  const id = codeId(code);
  return `${id}.${signature(id, secret)}`;
}

/** True when the cookie was signed by this server for a code that is still listed. */
export function verifyAccess(cookie: string | undefined, codes: string[], secret: string): boolean {
  const [id, sig, extra] = (cookie ?? "").split(".");
  if (!id || !sig || extra !== undefined) return false;
  if (!sameText(sig, signature(id, secret))) return false;
  return codes.some((code) => sameText(codeId(code), id));
}
