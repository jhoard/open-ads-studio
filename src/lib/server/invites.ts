import { cookies } from "next/headers";
import { parseCodes, signAccess, verifyAccess } from "./invite-codes";

// Invite codes for live generation. Set INVITE_CODES (comma or newline separated) to require one;
// leave it unset for local runs. Codes and the signing secret stay on the server.

const COOKIE = "oas_invite";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

const codes = (): string[] => parseCodes(process.env.INVITE_CODES);
// VISITOR_SALT is already a random server secret on every live deployment.
const secret = (): string => process.env.INVITE_SECRET ?? process.env.VISITOR_SALT ?? "open-ads-studio-local";

export const invitesRequired = (): boolean => codes().length > 0;

/** True when this browser holds a valid invite, or when no invites are required. Route handlers only. */
export async function hasAccess(): Promise<boolean> {
  if (!invitesRequired()) return true;
  return verifyAccess((await cookies()).get(COOKIE)?.value, codes(), secret());
}

/** Remember a matched code in this browser. Route handlers only. */
export async function grantAccess(code: string): Promise<void> {
  (await cookies()).set(COOKIE, signAccess(code, secret()), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: COOKIE_MAX_AGE, path: "/" });
}

export { codes as inviteCodes };
