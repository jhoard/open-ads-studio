import type { ApiError } from "@/lib/types";

/** Bound both the request and its JSON body, including login pages returned by deployment protection. */
export async function requestStatus<T extends { id: string }>(url: string, id: string, options: { resume?: boolean; fetcher?: typeof fetch; timeoutMs?: number } = {}): Promise<T | ApiError> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 20_000);
  try {
    const response = await (options.fetcher ?? fetch)(url, { method: options.resume ? "POST" : "GET", cache: "no-store", signal: controller.signal });
    const body: unknown = await response.json();
    if (body && typeof body === "object" && "error" in body && typeof body.error === "string") return { error: body.error };
    if (!response.ok || !body || typeof body !== "object" || !("id" in body) || body.id !== id || !("status" in body) || typeof body.status !== "string") {
      return { error: "The server did not return this job's status. Check status to try again." };
    }
    return body as T;
  } catch {
    return { error: "Could not check status. Check your connection and try again. Your generation is saved." };
  } finally {
    clearTimeout(timer);
  }
}
