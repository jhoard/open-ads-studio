import type { OutputKind, StageName } from "./types";
import type { Creative } from "./studio";

// When the label could not be restored, the model's own render is still saved. Show it, clearly marked,
// instead of leaving the user with only an error. It is never offered for approval or export.

export const RAW_RENDER_WARNING =
  "Your label could not be placed on this render, so this is the model's image as generated. Logos and small print are AI-drawn, not your artwork. It can't be exported as an ad, but you can download it.";

const VIDEO_STAGES: ReadonlySet<StageName> = new Set(["vfx-ltx", "vfx-reveal", "hero-h3"]);

export interface RawFallback {
  kind: OutputKind;
  url: string;
  downloadUrl: string;
}

/** The saved model render for a live job whose label restoration failed, or null when there is none to show. */
export function rawFallback(creative: Creative): RawFallback | null {
  if (creative.demo || creative.status !== "failed" || !creative.rawUrl) return null;
  const kind: OutputKind = creative.outputKind ?? (VIDEO_STAGES.has(creative.stage) ? "video" : "image");
  const separator = creative.rawUrl.includes("?") ? "&" : "?";
  return { kind, url: creative.rawUrl, downloadUrl: `${creative.rawUrl}${separator}download` };
}
