import { useRef, type ChangeEvent } from "react";
import { PACKAGING_FORMATS, type PackagingBrief } from "@/lib/packaging";

interface Props {
  brief: PackagingBrief;
  colors: string;
  busy: boolean;
  live: boolean;
  onChange: <K extends keyof PackagingBrief>(key: K, value: PackagingBrief[K]) => void;
  onColors: (value: string) => void;
  onReference: (event: ChangeEvent<HTMLInputElement>) => void;
}

export function BriefEditor({ brief, colors, busy, live, onChange, onColors, onReference }: Props) {
  const referenceInput = useRef<HTMLInputElement>(null);
  return <>
    <fieldset className="packaging-field-group">
      <legend>Product</legend>
      <div className="packaging-field-pair">
        <label className="field">Brand name <span className="visually-hidden">(required)</span><input className="input" required maxLength={100} value={brief.brandName} onChange={e => onChange("brandName", e.target.value)} autoComplete="organization" /></label>
        <label className="field">Product name <span className="visually-hidden">(required)</span><input className="input" required maxLength={120} value={brief.productName} onChange={e => onChange("productName", e.target.value)} /></label>
      </div>
      <label className="field">Product description <span className="visually-hidden">(required)</span><textarea className="input" required rows={3} maxLength={3000} value={brief.description} onChange={e => onChange("description", e.target.value)} placeholder="What is the product, and what should the packaging communicate?" /></label>
      <label className="field">Packaging format<select className="input" value={brief.format} onChange={e => onChange("format", e.target.value as PackagingBrief["format"])}>{Object.entries(PACKAGING_FORMATS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <p className="hint">Brand, product name and description are required.</p>
    </fieldset>
    <fieldset className="packaging-field-group">
      <legend>Packaging requirements</legend>
      <label className="field">Required packaging copy<textarea className="input" rows={3} maxLength={1800} value={brief.requiredCopy} onChange={e => onChange("requiredCopy", e.target.value)} placeholder="Brand, product name, size, and other text to include" /></label>
      <details className="packaging-disclosure-group">
        <summary>Audience and constraints <span>Optional</span></summary>
        <label className="field">Audience<input className="input" maxLength={1500} value={brief.audience} onChange={e => onChange("audience", e.target.value)} /></label>
        <label className="field">Constraints<textarea className="input" rows={3} maxLength={2000} value={brief.constraints} onChange={e => onChange("constraints", e.target.value)} placeholder="Materials, dimensions, required elements, or things to avoid" /></label>
      </details>
    </fieldset>
    <details className="packaging-disclosure-group packaging-brand-details">
      <summary>Brand and art direction <span>{brief.palette.length ? `${brief.palette.length} colors` : "Optional"}</span></summary>
      <label className="field">Brand colors<span className="hint">Up to six hex colors, separated by commas.</span><input className="input" value={colors} onChange={e => onColors(e.target.value)} placeholder="#193b31, #f0eadb" aria-invalid={brief.palette.some(c => !/^#[0-9a-f]{6}$/i.test(c))} /></label>
      <div className="packaging-swatches">{brief.palette.filter(c => /^#[0-9a-f]{6}$/i.test(c)).map((color, index) => <label key={index} className="packaging-swatch"><input type="color" aria-label={`Brand color ${index + 1}`} value={color} onChange={e => onColors(brief.palette.map((value, i) => i === index ? e.target.value : value).join(", "))} /><span>{color}</span></label>)}</div>
      <label className="field">Typography<input className="input" maxLength={500} value={brief.typography} onChange={e => onChange("typography", e.target.value)} placeholder="Typefaces or lettering direction" /></label>
      <label className="field">Visual direction<textarea className="input" rows={3} maxLength={2000} value={brief.visualDirection} onChange={e => onChange("visualDirection", e.target.value)} /></label>
    </details>
    <details className="packaging-disclosure-group">
      <summary>Reference image <span>{brief.referenceId ? "Attached" : "Optional"}</span></summary>
      <p className="hint">PNG, JPEG or WebP, up to 4 MB. Guides the initial concepts.</p>
      <button type="button" className="button button-secondary" disabled={busy || !live} onClick={() => referenceInput.current?.click()}>{brief.referenceId ? "Replace reference image" : "Upload reference image"}</button>
      <input ref={referenceInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={onReference} disabled={busy || !live} className="visually-hidden" tabIndex={-1} aria-label="Reference image file" />
      {brief.referenceId && <div className="packaging-reference-preview"><img src={`/api/packaging/reference/${brief.referenceId}`} alt="Your packaging reference" /><button className="link-button" onClick={() => onChange("referenceId", null)}>Remove reference</button></div>}
    </details>
    <details className="packaging-disclosure-group">
      <summary>Imported source text <span>{brief.sourceText ? "Saved with brief" : "Optional"}</span></summary>
      <textarea className="input" rows={6} maxLength={24000} value={brief.sourceText} onChange={e => onChange("sourceText", e.target.value)} aria-label="Imported source text" />
    </details>
  </>;
}
