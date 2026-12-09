"use client";

import { useState, type FormEvent } from "react";
import { MASK_THRESHOLD, MAX_MASK_BOXES, type MaskBox } from "@/lib/glyph-mask";
import type { UseUploadedProduct } from "@/lib/client/useUploadedProduct";
import { PRODUCT_TYPES, type ProductType } from "@/lib/scene-staging";

// The Product step for your own product: upload, wait for the cutout, box the label, tune, save.

const ACCEPT = "image/png,image/jpeg,image/webp";
const MAX_BYTES = 10 * 1024 * 1024;
const PRODUCT_TYPE_LABEL: Record<ProductType, string> = { packaging: "Packaging", apparel: "Apparel" };

interface UploadPanelProps {
  uploads: UseUploadedProduct;
  live: boolean;
  /** Live is on but this browser has not entered an invite code yet. */
  inviteRequired: boolean;
  boxes: MaskBox[];
  threshold: number;
  onBoxes: (boxes: MaskBox[]) => void;
  onThreshold: (threshold: number) => void;
  maskSaved: boolean;
  protectConfirmed: boolean;
  onConfirm: (confirmed: boolean) => void;
}

export function UploadPanel({ uploads, live, inviteRequired, boxes, threshold, onBoxes, onThreshold, maskSaved, protectConfirmed, onConfirm }: UploadPanelProps) {
  const { product, busy, error } = uploads;
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [productType, setProductType] = useState<ProductType>("packaging");
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setLocalError("The photo is larger than 10 MB.");
      return;
    }
    setLocalError(null);
    void uploads.upload(file, name, productType);
  };

  if (inviteRequired) {
    return <p className="notice">Your own product needs live generation. Enter your invite code in the banner above to upload.</p>;
  }
  if (!live) {
    return <p className="notice">Your own product needs live generation, which is off right now. Tauvel works with the example renders.</p>;
  }

  if (!product) {
    return (
      <form className="upload-form" onSubmit={submit}>
        <p className="hint">Use one product from one angle on a plain background. Upload front and back views separately. PNG, JPEG or WebP, up to 10 MB. Location and camera data are removed on upload.</p>
        <label className="field">
          <span className="field-label">Product photo</span>
          <input type="file" accept={ACCEPT} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </label>
        <label className="field">
          <span className="field-label">Product name</span>
          <input className="input" type="text" maxLength={60} value={name} placeholder="Your product" onChange={(event) => setName(event.target.value)} />
        </label>
        <div className="field">
          <span className="field-label" id="product-type-label">Product type</span>
          <div className="chips" role="group" aria-labelledby="product-type-label">
            {PRODUCT_TYPES.map((type) => (
              <button key={type} type="button" className="chip" aria-pressed={productType === type} onClick={() => setProductType(type)}>
                {PRODUCT_TYPE_LABEL[type]}
              </button>
            ))}
          </div>
          <p className="hint">Packaging stands on a surface. Apparel hangs or lies flat.</p>
        </div>
        {(localError ?? error) && <p className="notice notice-error" role="alert">{localError ?? error}</p>}
        {error && <button className="button button-secondary" type="button" onClick={() => void uploads.checkStatus()}>Check saved upload</button>}
        <button className="button" type="submit" disabled={!file || busy}>
          {busy ? "Uploading" : "Upload and cut out"}
        </button>
      </form>
    );
  }

  const share = product.protectedShare === null ? null : (product.protectedShare * 100).toFixed(1);
  return (
    <div className="upload-panel">
      <h2 className="step-subtitle">{product.name}</h2>
      {product.status === "cutting" && !error && product.processing?.state !== "paused" && <p className="status-line" role="status"><span className="status-dot" aria-hidden="true" />Cutting the product out with BiRefNet on Comfy Cloud...</p>}
      {product.status === "cutting" && (error || product.processing?.message) && <p className="notice notice-error" role="alert">{error || product.processing?.message}</p>}
      {product.status === "cutting" && <button className="button button-secondary" type="button" onClick={() => void uploads.checkStatus()}>Check status</button>}
      {product.status === "failed" && <p className="notice notice-error" role="alert">{product.error}</p>}
      {product.status === "ready" && (
        <>
          <p className="hint">Drag boxes over the label and logo in the preview, up to {MAX_MASK_BOXES}. Green marks the print to restore. Check that reflections and broad areas of material stay clear.</p>
          <label className="field">
            <span className="field-label">Threshold: {threshold}</span>
            <input type="range" min={MASK_THRESHOLD.min} max={MASK_THRESHOLD.max} value={threshold} onChange={(event) => onThreshold(Number(event.target.value))} aria-describedby="threshold-hint" />
            <span id="threshold-hint" className="hint">Lower catches fainter print; higher keeps only bold type.</span>
          </label>
          <div className="inline-actions">
            <button className="chip" type="button" disabled={boxes.length === 0} onClick={() => onBoxes(boxes.slice(0, -1))}>Undo last box</button>
            <button className="chip" type="button" disabled={boxes.length === 0} onClick={() => onBoxes([])}>Clear boxes</button>
            <button className="button" type="button" disabled={boxes.length === 0 || busy} onClick={() => void uploads.saveMask(boxes, threshold)}>
              {busy ? "Saving" : "Save label mask"}
            </button>
          </div>
          {maskSaved && share !== null && <p className="protect-legend">Protected: {share}% of the photo, the label detail inside your boxes</p>}
          {!maskSaved && boxes.length > 0 && <p className="hint" role="status">Unsaved label changes. Save the mask before continuing.</p>}
          {error && <p className="notice notice-error" role="alert">{error}</p>}
          <label className="check">
            <input type="checkbox" checked={protectConfirmed && maskSaved} disabled={!maskSaved} onChange={(event) => onConfirm(event.target.checked)} />
            Protect this region in every creative
          </label>
        </>
      )}
      <button className="link-button" type="button" onClick={uploads.forget}>Use a different photo</button>
    </div>
  );
}
