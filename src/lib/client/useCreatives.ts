"use client";

import { useCallback, useEffect, useState } from "react";
import type { RecipeId } from "@/lib/recipes";
import type { Creative, Objective } from "@/lib/studio";
import { TERMINAL_STATUSES, type ApiError, type Brand, type JobView } from "@/lib/types";

import { requestStatus } from "./status-request";

const POLL_INTERVAL_MS = 3000;
const STORAGE_KEY = "open-ads-studio.creatives";

export interface CreateRequest {
  brand?: Brand;
  recipe: RecipeId;
  /** "tauvel" or an uploaded product's ID. */
  productId?: string;
  directionId?: string;
  sourceCreativeId?: string;
}

export interface UseCreatives {
  creatives: Creative[];
  approved: Set<string>;
  /** Copy line per creative, edited on the Review step. */
  copy: Record<string, string>;
  error: string | null;
  submitting: boolean;
  create: (requests: CreateRequest[], objective: Objective) => Promise<boolean>;
  checkStatus: (id: string) => Promise<void>;
  toggleApproved: (id: string) => void;
  setCopy: (id: string, text: string) => void;
  remove: (id: string) => void;
}

interface Stored {
  creatives: Creative[];
  approved: string[];
  copy: Record<string, string>;
}

// Browser storage is a convenience only: creatives survive a refresh, and an empty or blocked store just starts fresh.
function loadStored(): Stored {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { creatives: [], approved: [], copy: {} };
    const parsed = JSON.parse(raw) as Partial<Stored>;
    return { creatives: parsed.creatives ?? [], approved: parsed.approved ?? [], copy: parsed.copy ?? {} };
  } catch {
    return { creatives: [], approved: [], copy: {} };
  }
}

function store(creatives: Creative[], approved: Set<string>, copy: Record<string, string>): void {
  try {
    const stored: Stored = { creatives, approved: [...approved], copy };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch {
    // Storage unavailable (private window, blocked site data): keep working in memory.
  }
}

async function readJson<T>(response: Response): Promise<T | ApiError> {
  try {
    return (await response.json()) as T | ApiError;
  } catch {
    return { error: `Server returned ${response.status}.` };
  }
}

const isRunning = (creative: Creative): boolean => !creative.demo && !creative.pollError && creative.processing?.state !== "paused" && !TERMINAL_STATUSES.includes(creative.status);

/** Submit recipes, poll each running job, and keep the set across refreshes. */
export function useCreatives(): UseCreatives {
  const [creatives, setCreatives] = useState<Creative[]>([]);
  const [approved, setApproved] = useState<Set<string>>(new Set());
  const [copy, setCopyMap] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const stored = loadStored();
    setCreatives(stored.creatives);
    setApproved(new Set(stored.approved));
    setCopyMap(stored.copy);
    setLoaded(true);
    let stopped = false;
    // Finished outputs can be repaired server-side. Reconcile once without resubmitting a job.
    for (const creative of stored.creatives.filter(item => !item.demo && TERMINAL_STATUSES.includes(item.status))) {
      void requestStatus<JobView>(`/api/jobs/${creative.id}`, creative.id).then(update => {
        if (!stopped && !("error" in update)) setCreatives(current => current.map(item => item.id === creative.id ? { ...item, ...update, pollError: null } : item));
      });
    }
    return () => { stopped = true; };
  }, []);

  useEffect(() => {
    if (loaded) store(creatives, approved, copy);
  }, [creatives, approved, copy, loaded]);

  const poll = useCallback(async (id: string, resume = false): Promise<void> => {
    const update = await requestStatus<JobView>(`/api/jobs/${id}`, id, { resume });
    setCreatives((current) => current.map((creative) => creative.id !== id ? creative : "error" in update
      ? { ...creative, pollError: update.error }
      : { ...creative, ...update, pollError: null }));
  }, []);

  const running = creatives.filter(isRunning).map((creative) => creative.id).join(",");
  useEffect(() => {
    if (!running) return;
    let stopped = false;
    const timers = running.split(",").map((id) => {
      let timer: ReturnType<typeof setTimeout>;
      const tick = async () => {
        await poll(id);
        if (!stopped) timer = setTimeout(tick, POLL_INTERVAL_MS);
      };
      timer = setTimeout(tick, POLL_INTERVAL_MS);
      return () => clearTimeout(timer);
    });
    return () => { stopped = true; timers.forEach((clear) => clear()); };
  }, [running, poll]);

  const checkStatus = useCallback((id: string) => poll(id, true), [poll]);

  const create = useCallback(async (requests: CreateRequest[], objective: Objective): Promise<boolean> => {
    setSubmitting(true);
    setError(null);
    try {
      const results = await Promise.all(
        requests.map(async (request) => {
          const response = await fetch("/api/runs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...request, idempotencyKey: crypto.randomUUID() }),
          });
          return readJson<Creative>(response);
        }),
      );
      const failures = results.filter((result): result is ApiError => "error" in result);
      const made = results.filter((result): result is Creative => !("error" in result)).map((creative) => ({ ...creative, objective }));
      if (failures.length) setError(failures.map((failure) => failure.error).join(" "));
      setCreatives((current) => [...made, ...current]);
      return made.length > 0;
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
      return false;
    } finally {
      setSubmitting(false);
    }
  }, []);

  const toggleApproved = useCallback((id: string): void => {
    setApproved((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const setCopy = useCallback((id: string, text: string): void => {
    setCopyMap((current) => ({ ...current, [id]: text }));
  }, []);

  const remove = useCallback((id: string): void => {
    setCreatives((current) => current.filter((creative) => creative.id !== id));
    setApproved((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }, []);

  return { creatives, approved, copy, error, submitting, create, checkStatus, toggleApproved, setCopy, remove };
}
