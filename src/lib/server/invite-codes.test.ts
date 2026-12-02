import assert from "node:assert/strict";
import { test } from "node:test";
import { matchCode, parseCodes, signAccess, verifyAccess } from "./invite-codes";

const SECRET = "test-secret";

test("codes are read from a comma or newline list, trimmed and upper-cased", () => {
  assert.deepEqual(parseCodes(" mike-2026-k7q9 ,\nTESTER-PX4M-82ZD\n\n"), ["MIKE-2026-K7Q9", "TESTER-PX4M-82ZD"]);
});

test("short codes are ignored so a typo in the setting cannot open the gate with a guessable code", () => {
  assert.deepEqual(parseCodes("abc, LONG-ENOUGH-1"), ["LONG-ENOUGH-1"]);
});

test("no setting means no codes", () => {
  assert.deepEqual(parseCodes(undefined), []);
  assert.deepEqual(parseCodes(""), []);
});

test("a typed code matches regardless of case and surrounding spaces", () => {
  const codes = parseCodes("MIKE-2026-K7Q9");
  assert.equal(matchCode("  mike-2026-k7q9 ", codes), "MIKE-2026-K7Q9");
});

test("a wrong or empty code does not match", () => {
  const codes = parseCodes("MIKE-2026-K7Q9");
  assert.equal(matchCode("MIKE-2026-K7Q8", codes), null);
  assert.equal(matchCode("", codes), null);
  assert.equal(matchCode("MIKE-2026-K7Q9-EXTRA", codes), null);
});

test("a signed access cookie verifies while its code is still listed", () => {
  const codes = parseCodes("MIKE-2026-K7Q9, TESTER-PX4M-82ZD");
  const cookie = signAccess("MIKE-2026-K7Q9", SECRET);
  assert.equal(verifyAccess(cookie, codes, SECRET), true);
});

test("removing a code from the setting revokes every cookie made with it", () => {
  const cookie = signAccess("MIKE-2026-K7Q9", SECRET);
  assert.equal(verifyAccess(cookie, parseCodes("TESTER-PX4M-82ZD"), SECRET), false);
});

test("a cookie signed with another secret, tampered, or malformed is refused", () => {
  const codes = parseCodes("MIKE-2026-K7Q9");
  const cookie = signAccess("MIKE-2026-K7Q9", SECRET);
  assert.equal(verifyAccess(signAccess("MIKE-2026-K7Q9", "other-secret"), codes, SECRET), false);
  assert.equal(verifyAccess(`${cookie.split(".")[0]}.AAAA`, codes, SECRET), false);
  assert.equal(verifyAccess("not-a-cookie", codes, SECRET), false);
  assert.equal(verifyAccess(undefined, codes, SECRET), false);
});

test("the cookie never contains the code itself", () => {
  assert.doesNotMatch(signAccess("MIKE-2026-K7Q9", SECRET), /MIKE/i);
});
