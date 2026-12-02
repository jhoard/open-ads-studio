"use client";

import { useState, type FormEvent } from "react";

// Unlock live generation in this browser with an invite code. The server checks it and sets a cookie.

const MAX_CODE_LENGTH = 64;

export function InviteForm({ onUnlocked }: { onUnlocked: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      if (response.ok) {
        setCode("");
        onUnlocked();
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? `Could not check the code (${response.status}).`);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="invite-form" onSubmit={submit}>
      <label className="field">
        <span className="field-label">Invite code</span>
        <input className="input" type="text" autoComplete="off" spellCheck={false} maxLength={MAX_CODE_LENGTH} value={code} placeholder="XXXX-XXXX-XXXX" onChange={(event) => setCode(event.target.value)} />
      </label>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <button className="button" type="submit" disabled={busy || !code.trim()}>
        {busy ? "Checking" : "Unlock live generation"}
      </button>
    </form>
  );
}
