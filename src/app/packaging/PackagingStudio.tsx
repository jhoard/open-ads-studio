"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { EMPTY_PACKAGING_BRIEF, PACKAGING_DIRECTIONS, PACKAGING_FORMATS, packagingBriefFromKit, packagingBriefFromMarkdown, readPackagingBrief, restorePackagingDraft, type PackagingBrief, type PackagingConceptView } from "@/lib/packaging";
import type { BrandKit } from "@/lib/brand-kit";
import type { LiveStatus } from "@/lib/studio";
import { TERMINAL_STATUSES } from "@/lib/types";
import { InviteForm } from "../studio/InviteForm";
import { WorkspaceNav } from "../studio/WorkspaceNav";

const DRAFT_KEY = "open-ads-studio.packaging-brief";
const SELECTED_KEY = "open-ads-studio.packaging-selected";
const statusLabel = (concept: PackagingConceptView): string => concept.submissionError || concept.job?.processing?.state === "paused" ? "Needs attention" : !concept.job ? "Submitting" : ({ queued: "Queued", running: "Generating", canceling: "Canceling", succeeded: "Ready", failed: "Failed", canceled: "Canceled", expired: "Expired" })[concept.job.status];
const pending = (concept: PackagingConceptView) => !concept.submissionError && (!concept.job || (!TERMINAL_STATUSES.includes(concept.job.status) && concept.job.processing?.state !== "paused"));

async function jsonRequest<T>(url: string, init: RequestInit = {}, timeout = 30000): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(timeout) });
  const body = await response.json().catch(() => { throw new Error("The server did not return a response. Check your connection and try again."); });
  if (!response.ok || (body && typeof body.error === "string")) throw new Error(body.error || `Request failed (${response.status}).`);
  return body as T;
}
const post = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export function PackagingStudio() {
  const [brief, setBrief] = useState<PackagingBrief>(EMPTY_PACKAGING_BRIEF);
  const [concepts, setConcepts] = useState<PackagingConceptView[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [live, setLive] = useState<LiveStatus | null>(null);
  const [url, setUrl] = useState("");
  const [colors, setColors] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const briefHeading = useRef<HTMLHeadingElement>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await jsonRequest<{ concepts: PackagingConceptView[]; live: LiveStatus }>("/api/packaging", {}, 20000);
      setConcepts(response.concepts); setLive(response.live); setConnectionError(null);
    } catch { setConnectionError("Could not check your saved concepts. Check status to reconnect; accepted jobs continue in the background."); }
  }, []);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) { const draft = restorePackagingDraft(JSON.parse(saved)); setBrief(draft); setColors(draft.palette.join(", ")); }
      setSelectedId(localStorage.getItem(SELECTED_KEY));
    } catch { /* Start with a blank brief if browser storage is unavailable. */ }
    setLoaded(true); void refresh();
  }, [refresh]);
  useEffect(() => { if (loaded) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(brief)); } catch { /* The current form still works. */ } } }, [brief, loaded]);
  useEffect(() => { if (selectedId) { try { localStorage.setItem(SELECTED_KEY, selectedId); } catch { /* Selection can remain in memory. */ } } }, [selectedId]);
  const hasPending = concepts.some(pending);
  useEffect(() => {
    if (!hasPending || connectionError) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => { await refresh(); if (!stopped) timer = setTimeout(tick, 4000); };
    timer = setTimeout(tick, 4000);
    return () => { stopped = true; clearTimeout(timer); };
  }, [hasPending, connectionError, refresh]);

  const selected = concepts.find(c => c.id === selectedId) ?? concepts[0] ?? null;
  let valid = false;
  try { readPackagingBrief(brief); valid = true; } catch { /* Show the missing requirements beside the action. */ }
  const update = <K extends keyof PackagingBrief>(key: K, value: PackagingBrief[K]) => setBrief(current => ({ ...current, [key]: value }));
  const adopt = (next: PackagingBrief, message: string) => { setBrief(next); setColors(next.palette.join(", ")); setNotice(message); setError(null); briefHeading.current?.focus(); };

  const importMarkdown = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 100000) throw new Error("Choose a Markdown brief under 100 KB and 24,000 characters.");
      adopt(packagingBriefFromMarkdown(await file.text()), "Brief imported. Review the fields and add any missing product details.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not read this brief."); }
  };
  const importWebsite = async () => {
    setBusy("website"); setError(null); setNotice(null);
    try {
      const { kit } = await jsonRequest<{kit:BrandKit}>("/api/brand",post({url}),70000);
      adopt(packagingBriefFromKit(kit), "Website brand details imported. Add the product and packaging requirements before generating.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not import this website."); }
    finally { setBusy(null); }
  };
  const uploadReference = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = ""; if (!file) return;
    setBusy("reference"); setError(null);
    try {
      if (file.size > 4*1024*1024) throw new Error("Choose a reference image under 4 MB.");
      const form = new FormData(); form.set("image",file);
      const { id } = await jsonRequest<{id:string}>("/api/packaging/reference",{method:"POST",body:form});
      update("referenceId",id); setNotice("Reference saved. It will guide the three initial concepts.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not upload the reference."); }
    finally { setBusy(null); }
  };
  const generate = async () => {
    setError(null); setBusy("generate"); setNotice(null);
    try {
      const reviewed = readPackagingBrief(brief);
      const results = await Promise.allSettled(PACKAGING_DIRECTIONS.map(direction => jsonRequest<PackagingConceptView>("/api/packaging",post({ requestKey: crypto.randomUUID(), brief: reviewed, direction: direction.id }))));
      const accepted = results.flatMap(r => r.status === "fulfilled" ? [r.value] : []);
      const failures = results.flatMap(r => r.status === "rejected" ? [r.reason instanceof Error ? r.reason.message : "A concept could not be submitted."] : []);
      if (accepted.length) { setSelectedId(accepted[0].id); setConcepts(current => [...accepted,...current.filter(c=>!accepted.some(a=>a.id===c.id))]); setNotice(`${accepted.length} concept requests saved. You can leave this page while they generate.`); }
      if (failures.length) setError([...new Set(failures)].join(" "));
      await refresh();
    } catch (error) { setError(error instanceof Error ? error.message : "Could not submit the concepts."); }
    finally { setBusy(null); }
  };
  const refine = async () => {
    if (!selected) return;
    setBusy("refine"); setError(null);
    try {
      const concept = await jsonRequest<PackagingConceptView>("/api/packaging",post({requestKey:crypto.randomUUID(),parentId:selected.id,feedback}));
      setConcepts(current=>[concept,...current]); setSelectedId(concept.id); setFeedback(""); setNotice("Revision saved. The original concept remains in your history.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not submit the revision."); }
    finally { setBusy(null); }
  };
  const resume = async (id: string) => {
    setBusy("resume"); setError(null);
    try { await jsonRequest("/api/packaging",post({resumeId:id})); await refresh(); }
    catch (error) { setError(error instanceof Error ? error.message : "Could not resume this concept."); }
    finally { setBusy(null); }
  };
  const regenerate = async () => {
    if (!selected) return;
    setBusy("regenerate"); setError(null);
    try {
      const concept = await jsonRequest<PackagingConceptView>("/api/packaging",post({requestKey:crypto.randomUUID(),brief:selected.brief,direction:selected.direction}));
      setConcepts(current=>[concept,...current]); setSelectedId(concept.id); setNotice("A new concept is generating. The failed attempt remains in your history.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not submit this direction."); }
    finally { setBusy(null); }
  };
  const download = async () => {
    if (!selected) return;
    setBusy("export"); setError(null);
    try {
      const response = await fetch(`/api/packaging/${selected.id}/export`,{signal:AbortSignal.timeout(70000)});
      if (!response.ok) throw new Error(await response.text());
      const href = URL.createObjectURL(await response.blob()); const link=document.createElement("a"); link.href=href; link.download=`${selected.brief.productName}-${selected.direction}.zip`; link.click(); setTimeout(()=>URL.revokeObjectURL(href),1000);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not export this concept."); }
    finally { setBusy(null); }
  };
  const select = (id: string) => { setSelectedId(id); setFeedback(""); };
  const ready = selected?.job?.status === "succeeded" && Boolean(selected.job.outputUrl);
  return <div className="shell packaging-shell">
    <a className="skip-link" href="#packaging-brief">Skip to packaging brief</a>
    <nav className="rail" aria-label="Studio navigation">
      <p className="rail-mark"><span>Open Ads<span className="wordmark-dot" aria-hidden="true">.</span></span><span className="rail-subtitle">Studio</span></p>
      <WorkspaceNav current="packaging" />
      <div className="packaging-rail-guide"><p>From brief to packaging.</p><ol><li>Review the brief</li><li>Explore three directions</li><li>Refine and export</li></ol></div>
      <div className="rail-bottom"><p>Concept visuals for design review.</p></div>
    </nav>
    <main className="controls packaging-controls" id="packaging-brief">
      <h1 className="step-title">Packaging concepts</h1>
      <p className="step-lede">Turn a client brief into three packaging directions. Choose one, refine it, and export the concept.</p>
      {live?.reason === "invite-required" && <div className="packaging-access"><p className="notice">Enter your invite code to generate. You can review your brief first.</p><InviteForm onUnlocked={()=>void refresh()} /></div>}
      {live && !live.live && live.reason !== "invite-required" && <p className="notice">{live.message}</p>}
      <section className="packaging-import" aria-labelledby="packaging-import-heading">
        <h2 className="step-subtitle" id="packaging-import-heading">Start with your brief</h2>
        <form onSubmit={event=>{event.preventDefault();void importWebsite();}}>
          <label className="field" htmlFor="packaging-url">Brand website</label>
          <div className="inline-form"><input id="packaging-url" className="input" value={url} onChange={e=>setUrl(e.target.value)} placeholder="yourbrand.com" inputMode="url" maxLength={300} /><button className="button button-secondary" disabled={Boolean(busy)||!url.trim()}>{busy==="website"?"Importing…":"Import website"}</button></div>
        </form>
        <button id="upload-packaging-brief" className="link-button" type="button" disabled={Boolean(busy)} onClick={()=>fileInput.current?.click()}>Upload a client brief (.md)</button>
        <input ref={fileInput} type="file" accept=".md,text/markdown,text/plain" className="visually-hidden" onChange={importMarkdown} aria-label="Client brief Markdown file" />
        <p className="hint">Or write the brief below. No product photo required.</p>
      </section>
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <section className="packaging-fields" aria-labelledby="review-brief-heading">
        <h2 id="review-brief-heading" className="step-subtitle" ref={briefHeading} tabIndex={-1}>Review the brief</h2>
        <label className="field"><span>Brand name <span aria-hidden="true">*</span></span><input className="input" required maxLength={100} value={brief.brandName} onChange={e=>update("brandName",e.target.value)} autoComplete="organization" /></label>
        <label className="field"><span>Product name <span aria-hidden="true">*</span></span><input className="input" required maxLength={120} value={brief.productName} onChange={e=>update("productName",e.target.value)} /></label>
        <label className="field"><span>Product description <span aria-hidden="true">*</span></span><textarea className="input" required rows={3} maxLength={3000} value={brief.description} onChange={e=>update("description",e.target.value)} placeholder="What is the product, and what should the packaging communicate?" /></label>
        <label className="field">Packaging format<select className="input" value={brief.format} onChange={e=>update("format",e.target.value as PackagingBrief["format"])}>{Object.entries(PACKAGING_FORMATS).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
        <label className="field">Audience<input className="input" maxLength={1500} value={brief.audience} onChange={e=>update("audience",e.target.value)} /></label>
        <label className="field">Required packaging copy<textarea className="input" rows={3} maxLength={1800} value={brief.requiredCopy} onChange={e=>update("requiredCopy",e.target.value)} placeholder="Brand, product name, size, and other text to include" /></label>
        <label className="field">Brand colors<span className="hint">Up to six hex colors, separated by commas.</span><input className="input" value={colors} onChange={e=>{setColors(e.target.value);update("palette",e.target.value.split(/[,\s]+/).filter(Boolean));}} placeholder="#193b31, #f0eadb" aria-invalid={brief.palette.some(c=>!/^#[0-9a-f]{6}$/i.test(c))} /></label>
        <label className="field">Typography<input className="input" maxLength={500} value={brief.typography} onChange={e=>update("typography",e.target.value)} placeholder="Typefaces or lettering direction" /></label>
        <label className="field">Visual direction<textarea className="input" rows={3} maxLength={2000} value={brief.visualDirection} onChange={e=>update("visualDirection",e.target.value)} /></label>
        <label className="field">Constraints<textarea className="input" rows={2} maxLength={2000} value={brief.constraints} onChange={e=>update("constraints",e.target.value)} placeholder="Materials, dimensions, required elements, or things to avoid" /></label>
        <details className="packaging-source"><summary>Imported source text</summary><textarea className="input" rows={6} maxLength={24000} value={brief.sourceText} onChange={e=>update("sourceText",e.target.value)} aria-label="Imported source text" /></details>
        <div className="packaging-reference"><label className="field">Reference image <span className="hint">Optional. PNG, JPEG or WebP, up to 4 MB.</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadReference} disabled={Boolean(busy)||!live?.live} /></label>{brief.referenceId && <div className="packaging-reference-preview"><img src={`/api/packaging/reference/${brief.referenceId}`} alt="Your packaging reference" /><button className="link-button" onClick={()=>update("referenceId",null)}>Remove reference</button></div>}</div>
      </section>
      <div className="packaging-generate">
        {live?.reason==="invite-required" ? <p className="hint">Unlock generation with the invite code above.</p> : <p className="hint">{live ? live.live ? `${live.remaining?.scene ?? live.limits.scene} image runs available today. Three directions use three runs; a refinement uses one.` : live.message : "Checking generation access…"}</p>}
        {!valid && <p className="hint">Add a brand, product name, and description. Check that colors are six-digit hex values.</p>}
        <button id="generate-packaging" className="button" type="button" disabled={!valid||Boolean(busy)||!live?.live} onClick={()=>void generate()}>{busy==="generate"?"Saving concepts…":"Generate three concepts"}</button>
      </div>
    </main>
    <aside className="packaging-workspace" aria-label="Packaging concepts and revisions">
      <div className="packaging-results-heading"><h2>Your concepts</h2><button className="link-button" onClick={()=>void refresh()}>Check status</button></div>
      {connectionError && <p className="notice notice-error" role="alert">{connectionError}</p>}
      {!concepts.length ? <div className="packaging-empty"><h3>One brief. Three distinct directions.</h3><p>Each direction explores a different layout, color treatment, and finish using your reviewed brief.</p><ol>{PACKAGING_DIRECTIONS.map(d=><li key={d.id}><strong>{d.name}</strong><span>{d.description}</span></li>)}</ol><p className="hint">Generated concepts will appear here. Your brief stays saved in this browser.</p></div> : <>
        <div className="packaging-grid">{concepts.map(concept=><article className="packaging-card" data-selected={selected?.id===concept.id} key={concept.id}>
          <button className="packaging-card-select" aria-pressed={selected?.id===concept.id} onClick={()=>select(concept.id)} aria-label={`Select ${concept.brief.productName}, ${concept.direction}, revision ${concept.revision}`}>
            {concept.job?.outputUrl ? <img src={concept.job.outputUrl} alt={`${concept.brief.productName}: ${concept.direction} packaging concept`} loading="lazy" /> : <span className="packaging-pending"><span>{statusLabel(concept)}</span><span className="hint">{concept.submissionError || concept.job?.errorMessage || "Your request is saved."}</span></span>}
            <span className="packaging-card-caption"><strong>{PACKAGING_DIRECTIONS.find(d=>d.id===concept.direction)?.name}{concept.revision>0?` · Revision ${concept.revision}`:""}</strong><span>{concept.brief.productName}</span><span className="hint">{selected?.id===concept.id?"Selected · ":""}{statusLabel(concept)}</span></span>
          </button>
        </article>)}</div>
        {selected && <section className="packaging-selection" aria-labelledby="selected-concept-heading">
          <div className="packaging-selection-head"><div><h2 id="selected-concept-heading">{PACKAGING_DIRECTIONS.find(d=>d.id===selected.direction)?.name}{selected.revision?` / Revision ${selected.revision}`:""}</h2><p>{selected.brief.brandName} · {selected.brief.productName} · {PACKAGING_FORMATS[selected.brief.format]}</p></div>{ready && <button className="button button-secondary" disabled={Boolean(busy)} onClick={()=>void download()}>{busy==="export"?"Preparing…":"Download concept pack"}</button>}</div>
          {(selected.submissionError || selected.job?.errorMessage || selected.job?.processing?.message) && <p className="notice notice-error" role="alert">{selected.submissionError || selected.job?.errorMessage || selected.job?.processing?.message}</p>}
          {(!selected.job || !TERMINAL_STATUSES.includes(selected.job.status)) && <button className="button button-secondary" disabled={Boolean(busy)||!live?.live} onClick={()=>void resume(selected.id)}>Resume this concept</button>}
          {ready && <><label className="field" htmlFor="packaging-feedback">Refine this concept<textarea id="packaging-feedback" className="input" value={feedback} onChange={e=>setFeedback(e.target.value)} maxLength={2000} rows={3} placeholder="For example: keep the layout, use a deeper green, and make the product name larger." /></label><button className="button" disabled={Boolean(busy)||!feedback.trim()||!live?.live} onClick={()=>void refine()}>{busy==="refine"?"Saving revision…":"Generate refinement"}</button><p className="hint">Uses one image run. The original concept is kept.</p></>}
          {selected.job && ["failed","expired","canceled"].includes(selected.job.status) && <><button className="button button-secondary" disabled={Boolean(busy)||!live?.live} onClick={()=>void regenerate()}>Generate this direction again</button><p className="hint">Starts a new concept and uses one image run.</p></>}
          {selected.parentId && <button className="link-button" onClick={()=>select(selected.parentId!)}>View parent concept</button>}
          {selected.feedback && <p className="packaging-revision-note">Requested changes: {selected.feedback}</p>}
          <details><summary>Brief used for this concept</summary><p>{selected.brief.description}</p><p>Required copy: {selected.brief.requiredCopy || "Brand and product name"}</p><p>Visual direction: {selected.brief.visualDirection || "As described by the selected direction"}</p></details>
          <p className="hint packaging-disclosure">AI-generated concept visuals for review. The pack includes the PNG, brief, direction, and generation details. Review text and manufacturing requirements before production.</p>
        </section>}
      </>}
    </aside>
  </div>;
}
