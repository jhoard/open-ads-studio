"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { emptyKit, neutralDirections, readBrand, restoreKit, type BrandKit } from "@/lib/brand-kit";
import { WorkspaceNav } from "./WorkspaceNav";
import { useCreatives, type CreateRequest } from "@/lib/client/useCreatives";
import { useUploadedProduct } from "@/lib/client/useUploadedProduct";
import { MASK_THRESHOLD, type MaskBox } from "@/lib/glyph-mask";
import { DIRECTION_EXAMPLES } from "@/lib/directions";
import { RAW_RENDER_WARNING, rawFallback } from "@/lib/raw-fallback";
import { directionsForProduct, kitWithDirection, type ProductType } from "@/lib/scene-staging";
import { findRecipe } from "@/lib/recipes";
import { distinctReviewCreatives, reviewCreativeKey } from "@/lib/review-creatives";
import type { Creative, LiveStatus, Objective, StudioData } from "@/lib/studio";
import type { ApiError, Brand } from "@/lib/types";
import { BrandPreview } from "./BrandPreview";
import { BoxEditor } from "./BoxEditor";
import { BrandStep } from "./BrandStep";
import { isReady, percent } from "./CreativeCard";
import { CreateStep, type CreatePreview } from "./CreateStep";
import { ExportStep } from "./ExportStep";
import { PreviewStage, type LabelReveal, type PreviewMedia } from "./PreviewStage";
import { LiveBanner } from "./LiveBanner";
import { ProductStep, type ProductChoice } from "./ProductStep";
import { UploadPanel } from "./UploadPanel";
import { ReviewStep, defaultCopy } from "./ReviewStep";

const STEPS = [
  { id: "brand", name: "Brand" },
  { id: "product", name: "Product" },
  { id: "create", name: "Create" },
  { id: "review", name: "Review" },
  { id: "export", name: "Export" },
] as const;
const BRAND = 0;
const PRODUCT = 1;
const CREATE = 2;
const REVIEW = 3;
const EXPORT = 4;

interface Preview {
  media: PreviewMedia | null;
  title: string;
  detail?: string;
  reveal?: LabelReveal | null;
  revealKey?: string;
  empty?: string;
  comparison?: { beforeUrl: string } | null;
}

const mediaOf = (creative: Creative, raw: boolean): PreviewMedia => ({
  kind: creative.outputKind ?? "image",
  url: raw && creative.rawUrl ? creative.rawUrl : (creative.outputUrl as string),
  glyphsUrl: raw ? null : creative.glyphsUrl,
});

export function Studio() {
  const [data, setData] = useState<StudioData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [brand, setBrand] = useState<BrandKit | null>(null);
  const [protectConfirmed, setProtectConfirmed] = useState(false);
  const [showProtect, setShowProtect] = useState(true);
  const [step, setStep] = useState(0);
  const [createPreview, setCreatePreview] = useState<CreatePreview>({ recipe: "scene", directionId: undefined });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const studio = useCreatives();
  const uploads = useUploadedProduct();
  const [choice, setChoice] = useState<ProductChoice>("upload");
  const [boxes, setBoxes] = useState<MaskBox[]>([]);
  const [threshold, setThreshold] = useState<number>(MASK_THRESHOLD.default);
  const [live, setLive] = useState<LiveStatus | null>(null);
  const controlsRef = useRef<HTMLElement>(null);
  const previousStep = useRef(step);

  useEffect(() => {
    fetch("/api/studio", { cache: "no-store" })
      .then(async (response) => (await response.json()) as StudioData | ApiError)
      .then((body) => {
        if ("error" in body) {
          setLoadError(body.error);
          return;
        }
        setData(body);
        let initial = emptyKit(body.directionCatalog);
        try {
          const saved = window.localStorage.getItem("open-ads-studio.brand");
          if (saved) initial = restoreKit(JSON.parse(saved));
        } catch { /* Unavailable or obsolete storage: start at import. */ }
        setBrand(initial);
        setChoice(initial.source === "cached" ? "tauvel" : "upload");
        setLive(body.live);
      })
      .catch(() => setLoadError("Could not reach the server."));
  }, []);

  const updateBrand = (next: BrandKit): void => {
    setBrand(next);
    if (brand?.source !== next.source || brand?.id !== next.id) {
      setChoice(next.source === "cached" ? "tauvel" : "upload");
      setProtectConfirmed(false);
    }
    try { window.localStorage.setItem("open-ads-studio.brand", JSON.stringify(next)); } catch { /* Keep working in memory. */ }
  };

  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    controlsRef.current?.scrollTo({ top: 0 });
    const heading = controlsRef.current?.querySelector("h1");
    heading?.setAttribute("tabindex", "-1");
    heading?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  // A saved upload brings back its boxes and threshold.
  const uploadId = uploads.product?.id;
  useEffect(() => {
    if (!uploads.product) return;
    setBoxes(uploads.product.boxes);
    setThreshold(uploads.product.threshold);
    // Only the mask load should reset the draft, not every poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadId]);

  // The visible selection must match what was saved before the visitor can confirm it.
  const maskSaved = uploads.product?.protectedShare != null && threshold === uploads.product.threshold && JSON.stringify(boxes) === JSON.stringify(uploads.product.boxes);
  const uploadReady = uploads.product?.status === "ready" && maskSaved;
  const activeProductId = choice === "upload" && uploads.product ? uploads.product.id : "tauvel";
  const productOf = (creative: Creative): string => creative.productId ?? "tauvel";

  const editBoxes = (next: MaskBox[]): void => { setBoxes(next); setProtectConfirmed(false); };
  const editThreshold = (next: number): void => { setThreshold(next); setProtectConfirmed(false); };

  const chooseProduct = (next: ProductChoice): void => {
    setChoice(next);
    setProtectConfirmed(false);
  };

  // A returning visitor with Tauvel creatives already made has been through Protect.
  const workspaceCreatives = studio.creatives.filter((creative) => (creative.brand?.id ?? "tauvel") === brand?.id && productOf(creative) === activeProductId);
  const reviewCreatives = distinctReviewCreatives(workspaceCreatives, studio.copy, studio.approved);
  const hasCreatives = reviewCreatives.length > 0;
  useEffect(() => {
    if (hasCreatives && choice === "tauvel") setProtectConfirmed(true);
  }, [hasCreatives, choice]);

  const refreshLive = useCallback((): void => {
    fetch("/api/limits", { cache: "no-store" })
      .then(async (response) => (await response.json()) as LiveStatus | ApiError)
      .then((body) => {
        if (!("error" in body)) setLive(body);
      })
      .catch(() => undefined);
  }, []);

  const onCreatePreview = useCallback((preview: CreatePreview) => setCreatePreview(preview), []);

  let brandReady = false;
  try { if (brand && brand.source !== "empty") { readBrand(brand); brandReady = true; } } catch { /* Keep invalid edits in Brand until corrected. */ }
  const approvedCreatives = reviewCreatives.filter((creative) => studio.approved.has(creative.id) && creative.outputUrl);
  const unlocked = [true, brandReady, brandReady && protectConfirmed && (choice === "tauvel" || uploadReady), hasCreatives, approvedCreatives.length > 0];
  const sceneSourceId =
    workspaceCreatives.find((creative) => !creative.demo && creative.stage === "scene-relight" && creative.status === "succeeded")?.id ?? null;
  const lastFallback = studio.creatives[0]?.fallback?.message ?? null;
  const pool = step === EXPORT ? approvedCreatives : reviewCreatives;
  const selected = pool.find((creative) => creative.id === selectedId) ?? pool[0] ?? null;

  // Scenes that suit the product: packaging stands, apparel hangs or lies flat. Falls back to the catalog when the kit has none.
  const locked = live?.reason === "invite-required";
  const productType: ProductType = choice === "upload" ? (uploads.product?.productType ?? "packaging") : "packaging";
  const catalog = data && brand ? (brand.source === "cached" ? data.directionCatalog : neutralDirections(data.directionCatalog)) : [];
  const createDirections = brand ? directionsForProduct(brand.sceneDirections, catalog, productType) : [];

  /** The kit sent with a run must contain the chosen direction, or the server falls back to the kit's first. */
  const kitFor = (directionId: string | undefined): Brand => {
    const chosen = createDirections.find((direction) => direction.id === directionId);
    return readBrand(chosen && brand ? { ...brand, sceneDirections: kitWithDirection(brand.sceneDirections, chosen) } : brand);
  };

  const create = async (requests: CreateRequest[], objective: Objective): Promise<void> => {
    const made = await studio.create(
      requests.map((request) => ({ ...request, productId: activeProductId, brand: kitFor(request.directionId) })),
      objective,
    );
    refreshLive();
    if (!made) return;
    setSelectedId(null);
    setStep(REVIEW);
  };

  const select = (id: string): void => {
    setSelectedId(id);
  };

  const matchingReviewIds = (id: string): string[] => {
    const creative = studio.creatives.find((entry) => entry.id === id);
    if (!creative) return [];
    const key = reviewCreativeKey(creative, studio.copy);
    return [...new Set(studio.creatives.filter((entry) => reviewCreativeKey(entry, studio.copy) === key).map((entry) => entry.id))];
  };

  const toggleReviewApproval = (id: string): void => {
    const nextApproved = !studio.approved.has(id);
    for (const match of matchingReviewIds(id)) {
      if (studio.approved.has(match) !== nextApproved) studio.toggleApproved(match);
    }
  };

  const removeReview = (id: string): void => {
    for (const match of matchingReviewIds(id)) studio.remove(match);
  };

  const preview = useMemo((): Preview | null => {
    if (!data || !brand) return null;
    if (step === BRAND) return { media: null, title: brand.name, detail: "Identity reference" };
    if (step === PRODUCT && choice === "upload") {
      const upload = uploads.product;
      if (!upload) return { media: null, title: "Your product", empty: "Upload a product photo to start." };
      const share = upload.protectedShare === null ? "Box the label to protect it" : `${(upload.protectedShare * 100).toFixed(1)}% of the photo is protected`;
      return { media: { kind: "image", url: upload.packshotUrl ?? upload.photoUrl }, title: upload.name, detail: upload.status === "ready" ? share : "Cutting out" };
    }
    if (step === PRODUCT) {
      const share = data.product.protectedShare === null ? "" : `${(data.product.protectedShare * 100).toFixed(1)}% of the photo is protected`;
      return { media: { kind: "image", url: data.product.photoUrl }, title: data.product.name, detail: share };
    }
    if (step === CREATE) {
      const recipe = findRecipe(createPreview.recipe);
      if (!recipe) return null;
      const direction = createDirections.find((entry) => entry.id === createPreview.directionId);
      const example = recipe.id === "scene" ? DIRECTION_EXAMPLES[createPreview.directionId ?? ""] : recipe.example;
      const title = recipe.id === "scene" && direction ? `${recipe.label}: ${direction.label}` : recipe.label;
      const detail = [...recipe.models, ...recipe.workflows].join(", ");
      if (choice === "upload") return { media: uploads.product?.packshotUrl ? { kind: "image", url: uploads.product.packshotUrl } : null, title, detail: "Your product reference. The generated scene will appear in Review.", empty: "Upload your product to create a scene." };
      if (!example) return { media: null, title, detail, empty: `${direction?.label ?? "This direction"} has no approved render yet. It still runs live.` };
      return { media: { kind: example.kind, url: example.url, posterUrl: example.posterUrl }, title, detail: example.labelMatch ? `${detail}. Label match ${percent(example.labelMatch)}` : detail };
    }
    if (!selected) return { media: null, title: step === REVIEW ? "Review" : "Export", empty: step === REVIEW ? "Make creatives in Create to review them here." : "Approve creatives in Review to export them." };
    const raw = rawFallback(selected);
    if (raw) return { media: { kind: raw.kind, url: raw.url }, title: selected.label, detail: RAW_RENDER_WARNING };
    if (!isReady(selected)) return { media: null, title: selected.label, empty: "Rendering on Comfy Cloud. The preview appears when it lands." };
    const comparing = step === REVIEW && Boolean(selected.rawUrl);
    const scored = selected.labelMatch !== null && selected.modelLabelMatch !== null;
    return {
      media: mediaOf(selected, false),
      comparison: comparing ? { beforeUrl: selected.rawUrl as string } : null,
      title: selected.label,
      detail: step === EXPORT ? `"${studio.copy[selected.id] ?? defaultCopy(selected, data.copyLines)}"` : undefined,
      reveal: step === REVIEW && scored && !comparing ? { from: selected.modelLabelMatch as number, to: selected.labelMatch as number } : null,
      revealKey: selected.id,
    };
  }, [data, brand, step, createPreview, selected, studio.copy, choice, uploads.product]);

  const uploadForEditor = uploads.product?.status === "ready" && uploads.product.packshotUrl && uploads.product.cutoutUrl ? uploads.product : null;
  const protectOverlay =
    step === PRODUCT && choice === "upload" ? (
      uploadForEditor ? (
        <BoxEditor packshotUrl={uploadForEditor.packshotUrl as string} cutoutUrl={uploadForEditor.cutoutUrl as string} boxes={boxes} threshold={threshold} onBoxes={editBoxes} />
      ) : undefined
    ) : step === PRODUCT && showProtect && data?.product.protectMaskUrl ? (
      <span className="protect-overlay" style={{ "--mask-url": `url(${data.product.protectMaskUrl})` } as CSSProperties} aria-hidden="true" />
    ) : undefined;

  return (
    <div className="studio-app ads-app">
      <a className="skip-link" href="#studio-editor">Skip to editor</a>
      <WorkspaceNav current="ads" />
      <div className="shell ads-shell">
      <nav className="rail" aria-label="Creative workflow">
        <ol>
          {STEPS.map((entry, index) => (
            <li key={entry.id}>
              <button
                type="button"
                aria-disabled={!unlocked[index]}
                aria-current={index === step ? "step" : undefined}
                aria-describedby={!unlocked[index] ? `step-${entry.id}-reason` : undefined}
                onClick={() => { if (unlocked[index]) setStep(index); }}
              >
                <span className="step-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span className="step-name">{entry.name}</span>
                <span className="visually-hidden">{index === step ? ", current step" : !unlocked[index] ? ", unavailable" : ""}</span>
              </button>
              {!unlocked[index] && <span id={`step-${entry.id}-reason`} className="visually-hidden">
                {index === PRODUCT ? "Import your website or brand .md first." : index === CREATE ? "Confirm product protection in Product first." : index === REVIEW ? "Create a creative first." : "Approve a creative in Review first."}
              </span>}
            </li>
          ))}
        </ol>
        <div className="rail-bottom">
          {data && <p className="mode-pill" data-mode={live?.live ? "live" : "demo"}><span className="mode-dot" aria-hidden="true" />{live?.live ? "Live generation" : locked ? "Invite needed" : "Demo workspace"}</p>}
          <p>{live?.live ? "Powered by ComfyUI" : locked ? "Enter your code to generate." : "Example renders. No generation."}</p>
        </div>
      </nav>

      <main className="controls" id="studio-editor" ref={controlsRef} tabIndex={-1}>
        {loadError && <p className="notice notice-error" role="alert">{loadError}</p>}
        {live && (step === CREATE || !live.live || Boolean(lastFallback)) && <LiveBanner live={live} lastFallback={lastFallback} onUnlocked={refreshLive} />}
        {data && brand ? (
          <>
            {step === BRAND && <BrandStep kit={brand} catalog={brand.source === "cached" ? data.directionCatalog : neutralDirections(data.directionCatalog)} onKit={updateBrand} sample={data.brand} />}
            {step === PRODUCT && (
              <ProductStep
                product={data.product}
                choice={choice}
                onChoice={chooseProduct}
                uploadPanel={
                  <UploadPanel
                    uploads={uploads}
                    live={Boolean(live?.live)}
                    inviteRequired={live?.reason === "invite-required"}
                    boxes={boxes}
                    threshold={threshold}
                    onBoxes={editBoxes}
                    onThreshold={editThreshold}
                    maskSaved={maskSaved}
                    protectConfirmed={protectConfirmed}
                    onConfirm={setProtectConfirmed}
                  />
                }
                showProtect={showProtect}
                onShowProtect={setShowProtect}
                protectConfirmed={protectConfirmed}
                onConfirm={setProtectConfirmed}
              />
            )}
            {step === CREATE && (
              <CreateStep
                directions={createDirections}
                showExamples={choice === "tauvel"}
                available={{
                  "reveal-keyframes": activeProductId === "tauvel" && (data.mode === "demo" || data.product.reveal !== null),
                  "scene-still": (choice === "tauvel" && data.mode === "demo") || sceneSourceId !== null,
                }}
                sceneSourceId={sceneSourceId}
                mode={data.mode}
                submitting={studio.submitting}
                error={studio.error}
                onPreview={onCreatePreview}
                onCreate={create}
              />
            )}
            {step === REVIEW && (
              <ReviewStep
                creatives={reviewCreatives}
                selected={selected}
                approved={studio.approved}
                copy={studio.copy}
                copyLines={data.copyLines}
                safety={data.safety}
                onSelect={select}
                onCopyChange={studio.setCopy}
                onToggleApproved={toggleReviewApproval}
                onCheckStatus={studio.checkStatus}
                onRemove={removeReview}
              />
            )}
            {step === EXPORT && (
              <ExportStep
                creatives={approvedCreatives}
                selectedId={selected?.id ?? null}
                onSelect={select}
                copyFor={(creative: Creative) => studio.copy[creative.id] ?? defaultCopy(creative, data.copyLines)}
                safety={data.safety}
              />
            )}

            <div className="step-nav">
              <p className="step-nav-hint">
                {step === BRAND ? brandReady ? "Review your kit, then add your product." : "Import your website or brand .md to continue." : step === PRODUCT && !protectConfirmed ? "Confirm product protection to continue." : step === REVIEW && approvedCreatives.length === 0 ? "Approve a creative to unlock exports." : `Step ${step + 1} of ${STEPS.length}`}
              </p>
              <div className="step-nav-buttons">
              {step > 0 && (
                <button className="button button-secondary" type="button" onClick={() => setStep(step - 1)}>
                  Back
                </button>
              )}
              {step < STEPS.length - 1 && step !== CREATE && (
                <button className="button" type="button" disabled={!unlocked[step + 1]} onClick={() => setStep(step + 1)}>
                  Continue to {STEPS[step + 1].name}
                </button>
              )}
              </div>
            </div>
          </>
        ) : (
          !loadError && <p className="empty" role="status">Loading the studio...</p>
        )}
      </main>

      {preview && (
        <PreviewStage
          media={preview.media}
          title={preview.title}
          detail={preview.detail}
          reveal={preview.reveal}
          revealKey={preview.revealKey}
          empty={preview.empty}
          comparison={preview.comparison}
          overlay={protectOverlay}
          custom={step === BRAND && brand && brand.source !== "empty" ? <BrandPreview kit={brand} /> : undefined}
        />
      )}
      </div>
    </div>
  );
}
