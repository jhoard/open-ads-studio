"use client";

import { safetyForCreative, type BrandSafety, type Creative, type Objective } from "@/lib/studio";
import { CreativeDetail, CreativeRow } from "./CreativeCard";

interface ReviewStepProps {
  creatives: Creative[];
  selected: Creative | null;
  approved: Set<string>;
  copy: Record<string, string>;
  copyLines: Record<Objective, string[]>;
  safety: BrandSafety;
  onSelect: (id: string) => void;
  onCopyChange: (id: string, text: string) => void;
  onToggleApproved: (id: string) => void;
  onCheckStatus: (id: string) => void;
  onRemove: (id: string) => void;
}

/** The line a creative starts with: the first suggestion for its objective. */
export const defaultCopy = (creative: Creative, lines: Record<Objective, string[]>): string => creative.brand && creative.brand.id !== "tauvel" ? creative.brand.tagline || creative.brand.name : lines[creative.objective ?? "awareness"][0] ?? "";

export function ReviewStep({ creatives, selected, approved, copy, copyLines, safety, onSelect, onCopyChange, onToggleApproved, onRemove, onCheckStatus }: ReviewStepProps) {
  return (
    <section className="step" aria-labelledby="review-heading">
      <h1 id="review-heading" className="step-title">
        Review
      </h1>
      <p className="step-lede">
        Drag the preview divider to compare the model output with the restored label. Check your copy, then approve the final creative.
      </p>
      {creatives.length === 0 ? (
        <p className="empty">No creatives yet. Make some in Create.</p>
      ) : (
        <>
          <ul className="creative-list">
            {creatives.map((creative) => (
              <CreativeRow key={creative.id} creative={creative} selected={selected?.id === creative.id} approved={approved.has(creative.id)} onSelect={() => onSelect(creative.id)} />
            ))}
          </ul>
          {selected && (
            <CreativeDetail
              creative={selected}
              approved={approved.has(selected.id)}
              copy={copy[selected.id] ?? defaultCopy(selected, copyLines)}
              copyLines={selected.brand && selected.brand.id !== "tauvel" ? Object.fromEntries(Object.keys(copyLines).map((key) => [key, [selected.brand?.tagline || selected.brand?.name || ""]])) as Record<Objective, string[]> : copyLines}
              safety={safetyForCreative(selected, safety)}
              onCopyChange={(text) => onCopyChange(selected.id, text)}
              onToggleApproved={() => onToggleApproved(selected.id)}
              onCheckStatus={() => onCheckStatus(selected.id)}
              onRemove={() => onRemove(selected.id)}
            />
          )}
        </>
      )}
    </section>
  );
}
