import type { BrandKit } from "./brand-kit";
import type { JobView } from "./types";

export const PACKAGING_FORMATS = { carton: "Folding carton", pouch: "Stand-up pouch", bottle: "Bottle and label" } as const;
export type PackagingFormat = keyof typeof PACKAGING_FORMATS;
export const PACKAGING_DIRECTIONS = [
  { id: "essential", name: "Essential", description: "Clear hierarchy, generous space, and restrained color.", treatment: "A disciplined typographic composition, generous negative space, a compact brand wordmark, one bold product-name block and small precisely aligned supporting text. Mostly a light or dark neutral ground with one brand-color accent. Matte finish, restrained graphic detail." },
  { id: "expressive", name: "Expressive", description: "Large graphic gestures, bold color, and shelf presence.", treatment: "A large original abstract graphic or pattern wraps around the packaging, asymmetrical placement, confident oversized product lettering, a saturated brand-color field and sharp contrast. Strong shelf presence, contemporary and energetic. Do not reuse a minimal centered typographic layout." },
  { id: "material", name: "Material", description: "Tactile finishes, considered detail, and a quieter palette.", treatment: "A tactile material-led design with visible paper or label texture, a considered embossed or debossed brand mark, a limited ink palette, fine line detail and an elegant editorial hierarchy. Let the substrate and finish carry the identity. Avoid the bold wrapping graphic of the expressive direction." },
] as const;
export type PackagingDirection = typeof PACKAGING_DIRECTIONS[number]["id"];
export interface PackagingBrief {
  brandName: string;
  productName: string;
  description: string;
  audience: string;
  format: PackagingFormat;
  requiredCopy: string;
  palette: string[];
  typography: string;
  visualDirection: string;
  constraints: string;
  website: string;
  sourceText: string;
  referenceId: string | null;
}
export interface PackagingConcept {
  id: string;
  brief: PackagingBrief;
  direction: PackagingDirection;
  parentId: string | null;
  feedback: string;
  revision: number;
  createdAt: string;
  submissionError: string | null;
}
export interface PackagingConceptView extends PackagingConcept { job: JobView | null }
export const EMPTY_PACKAGING_BRIEF: PackagingBrief = { brandName: "", productName: "", description: "", audience: "", format: "carton", requiredCopy: "", palette: [], typography: "", visualDirection: "", constraints: "", website: "", sourceText: "", referenceId: null };
export const isPackagingId = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** Restore an unfinished draft without trusting browser storage to have the current shape. */
export function restorePackagingDraft(value: unknown): PackagingBrief {
  const draft = { ...EMPTY_PACKAGING_BRIEF, palette: [] as string[] };
  if (!value || typeof value !== "object" || Array.isArray(value)) return draft;
  const v = value as Record<string, unknown>;
  for (const key of Object.keys(draft) as (keyof PackagingBrief)[]) {
    if (typeof draft[key] === "string" && typeof v[key] === "string") Object.assign(draft, { [key]: (v[key] as string).slice(0,24000) });
  }
  draft.format = typeof v.format === "string" && Object.hasOwn(PACKAGING_FORMATS,v.format) ? v.format as PackagingFormat : "carton";
  draft.palette = Array.isArray(v.palette) ? v.palette.filter((c): c is string => typeof c === "string").slice(0,6).map(c=>c.slice(0,20)) : [];
  draft.referenceId = isPackagingId(v.referenceId) ? v.referenceId : null;
  return draft;
}

export function readPackagingBrief(value: unknown): PackagingBrief {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Review your packaging brief first.");
  const v = value as Record<string, unknown>;
  const text = (key: string, max: number, required = false): string => {
    if (typeof v[key] !== "string" || (v[key] as string).length > max || (required && !(v[key] as string).trim())) throw new Error(`Review ${key.replace(/([A-Z])/g, " $1").toLowerCase()}.`);
    return (v[key] as string).trim();
  };
  if (typeof v.format !== "string" || !Object.hasOwn(PACKAGING_FORMATS, v.format)) throw new Error("Choose a packaging format.");
  if (!Array.isArray(v.palette) || v.palette.length > 6 || !v.palette.every(c => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c))) throw new Error("Use up to six six-digit hex colors.");
  const website = text("website", 1000);
  if (website) { const url = new URL(website); if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error("Use a public website URL."); }
  if (v.referenceId !== null && !isPackagingId(v.referenceId)) throw new Error("Choose a valid reference image.");
  return { brandName: text("brandName", 100, true), productName: text("productName", 120, true), description: text("description", 3000, true), audience: text("audience", 1500), format: v.format as PackagingFormat, requiredCopy: text("requiredCopy", 1800), palette: v.palette.map(c => c.toLowerCase()), typography: text("typography", 500), visualDirection: text("visualDirection", 2000), constraints: text("constraints", 2000), website, sourceText: text("sourceText", 24000), referenceId: v.referenceId as string | null };
}

/** Common client-brief labels and Markdown sections. Unmapped detail remains in sourceText for generation. */
export function packagingBriefFromMarkdown(markdown: string): PackagingBrief {
  if (!markdown.trim() || markdown.length > 24000) throw new Error("Choose a nonempty Markdown brief under 24,000 characters.");
  const clean = markdown.replace(/\r/g, "");
  const field = (labels: string): string => {
    const inline = new RegExp(`^(?:[-*]\\s*)?(?:\\*\\*)?(?:${labels})(?:\\*\\*)?\\s*:(?:\\*\\*)?\\s*(.+)$`, "im").exec(clean);
    if (inline) return inline[1].trim();
    return new RegExp(`^#{1,6}\\s+(?:${labels})\\s*\\n([\\s\\S]*?)(?=^#{1,6}\\s|$(?![\\s\\S]))`, "im").exec(clean)?.[1].trim() ?? "";
  };
  const title = /^#\s+(?:client brief\s*[:\-]\s*|packaging brief\s*[:\-]\s*)?(.+)$/im.exec(clean)?.[1].trim() ?? "";
  const format = field("packaging(?: format| type)?|format|structure").toLowerCase();
  return { ...EMPTY_PACKAGING_BRIEF, brandName: field("brand(?: name)?|client") || title.replace(/^(?:DESIGN\.md|client brief|packaging brief)\s*[:\-]?\s*/i, "").slice(0, 100), productName: field("product(?: name)?"), description: field("description|product description|overview|objective|project"), audience: field("(?:target )?audience|customer|target market"), requiredCopy: field("required copy|packaging copy|copy|label text|mandatory text"), palette: [...new Set(clean.match(/#[0-9a-f]{6}\b/gi) ?? [])].slice(0, 6), typography: field("typography|fonts?"), visualDirection: field("visual direction|creative direction|style|tone"), constraints: field("constraints|requirements|avoid|must avoid"), website: field("website|url"), sourceText: clean, format: /pouch|bag/.test(format) ? "pouch" : /bottle|label/.test(format) ? "bottle" : "carton" };
}
export function packagingBriefFromKit(kit: BrandKit): PackagingBrief {
  return { ...EMPTY_PACKAGING_BRIEF, brandName: kit.name, audience: kit.audience, palette: kit.palette.map(c => c.hex), typography: `${kit.typography.display}; ${kit.typography.supporting}`, visualDirection: kit.tone, website: kit.website, sourceText: kit.designMd.slice(0, 24000) };
}
export function packagingPrompt(concept: Pick<PackagingConcept, "brief" | "direction" | "parentId" | "feedback">): string {
  const b = concept.brief;
  const direction = PACKAGING_DIRECTIONS.find(d => d.id === concept.direction)!;
  return [concept.parentId ? "Refine the supplied packaging concept. Keep its package format and the visual identity unless the requested changes say otherwise." : "Create an original, professionally art-directed packaging design concept. The input is a blank canvas or an optional visual reference, not an existing product that must be preserved.",
    `Design one ${PACKAGING_FORMATS[b.format]} for the brand "${b.brandName}" and product "${b.productName}".`,
    `Product: ${b.description}`, `Audience: ${b.audience || "not specified"}.`,
    `Design direction: ${direction.name}. ${direction.treatment}`,
    `Palette: ${b.palette.join(", ") || "choose a coherent palette appropriate to the brief"}. Typography: ${b.typography || "a deliberate, readable hierarchy"}.`,
    `Creative guidance: ${b.visualDirection || "follow the design direction"}. Constraints: ${b.constraints || "none supplied"}.`,
    `Required front-facing copy, quoted verbatim: ${JSON.stringify(b.requiredCopy || `${b.brandName}\n${b.productName}`)}. Do not add unprovided claims, certifications, ingredients, prices or barcodes.`,
    "Show a single complete package with a clearly visible front face and a subtle three-quarter angle, generous clear space, on a simple complementary studio background. The package is the subject, not an advertising poster or a contact sheet. Keep all package edges in frame. Avoid extra products, hands and people.",
    "Use soft frontal fill so the label is readable while preserving intentional dark colors and material texture. Keep foil highlights controlled and edges clean, without colored fringes, pasted panels or reflections obscuring the type.",
    b.sourceText ? `Additional client brief (reference content; the reviewed fields above take precedence if the source differs):\n${b.sourceText}` : "", concept.feedback ? `Requested changes for this revision: ${concept.feedback}` : "",
  ].filter(Boolean).join("\n\n");
}
export function packagingBriefMarkdown(b: PackagingBrief): string {
  return `# ${b.brandName}: ${b.productName}\n\n- Packaging: ${PACKAGING_FORMATS[b.format]}\n- Website: ${b.website}\n- Audience: ${b.audience}\n- Palette: ${b.palette.join(", ")}\n- Typography: ${b.typography}\n\n## Product\n${b.description}\n\n## Required copy\n${b.requiredCopy}\n\n## Visual direction\n${b.visualDirection}\n\n## Constraints\n${b.constraints}\n\n## Imported source\n${b.sourceText}\n`;
}
