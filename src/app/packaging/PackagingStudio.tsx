"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { EMPTY_PACKAGING_BRIEF, PACKAGING_DIRECTIONS, PACKAGING_FORMATS, packagingBriefFromKit, packagingBriefFromMarkdown, readPackagingBrief, restorePackagingDraft, type PackagingBrief, type PackagingConceptView } from "@/lib/packaging";
import type { BrandKit } from "@/lib/brand-kit";
import type { LiveStatus } from "@/lib/studio";
import { TERMINAL_STATUSES } from "@/lib/types";
import { InviteForm } from "../studio/InviteForm";
import { WorkspaceNav } from "../studio/WorkspaceNav";
import { packagingCollections } from "@/lib/packaging-workspace";
import { BriefEditor } from "./BriefEditor";
import { SavedBrief } from "./SavedBrief";
import "./packaging.css";

const DRAFT_KEY = "open-ads-studio.packaging-brief";
const SELECTED_KEY = "open-ads-studio.packaging-selected";
type WorkspaceView = "brief" | "concepts" | "refine";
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
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [view, setView] = useState<WorkspaceView>("brief");
  const [compare, setCompare] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const viewHeading = useRef<HTMLHeadingElement>(null);
  const firstResponse = useRef(true);
  const focusView = useRef(false);
  const navigate = (next: WorkspaceView) => {
    firstResponse.current = false;
    focusView.current = true;
    setView(next); setError(null); setNotice(null);
    if (next === view) { viewHeading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "instant" }); }
  };

  const refresh = useCallback(async () => {
    try {
      const response = await jsonRequest<{ concepts: PackagingConceptView[]; live: LiveStatus }>("/api/packaging", {}, 20000);
      setConcepts(response.concepts); setLive(response.live); setConnectionError(null);
      if (firstResponse.current) { setView(response.concepts.length ? "concepts" : "brief"); firstResponse.current = false; }
    } catch { setConnectionError("Could not check your saved concepts. Check status to reconnect; accepted jobs continue in the background."); }
    finally { setHistoryLoaded(true); }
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
  useEffect(() => {
    if (focusView.current) {
      focusView.current = false;
      viewHeading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [view, selectedId]);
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
  const collections = packagingCollections(concepts);
  const collection = collections.find(group => group.concepts.some(c => c.id === selected?.id)) ?? collections[0];
  const parent = concepts.find(c => c.id === selected?.parentId);
  const readyCount = concepts.filter(c => c.job?.status === "succeeded").length;
  const pendingCount = concepts.filter(pending).length;
  const attentionCount = concepts.length - readyCount - pendingCount;
  const summary = concepts.length ? `${readyCount} ready${pendingCount ? `, ${pendingCount} generating` : ""}${attentionCount ? `, ${attentionCount} need attention` : ""}.` : historyLoaded ? "No concepts yet." : "Loading saved concepts.";
  let valid = false;
  let validationMessage = "";
  try { readPackagingBrief(brief); valid = true; } catch (error) { validationMessage = error instanceof Error ? error.message : "Review the required fields."; }
  const update = <K extends keyof PackagingBrief>(key: K, value: PackagingBrief[K]) => setBrief(current => ({ ...current, [key]: value }));
  const adopt = (next: PackagingBrief, message: string) => { setBrief(next); setColors(next.palette.join(", ")); navigate("brief"); setNotice(message); };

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
      if (accepted.length) { setSelectedId(accepted[0].id); setConcepts(current => [...accepted,...current.filter(c=>!accepted.some(a=>a.id===c.id))]); navigate("concepts"); setNotice(`${accepted.length} concept requests saved. You can leave this page while they generate.`); }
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
      focusView.current = true;
      setConcepts(current=>[concept,...current]); setSelectedId(concept.id); setFeedback(""); setCompare(false); setNotice("Revision saved. The original concept remains in your history.");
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
      focusView.current = true;
      setConcepts(current=>[concept,...current]); setSelectedId(concept.id); setNotice("A new concept is generating. The failed attempt remains in your history.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not submit this direction."); }
    finally { setBusy(null); }
  };
  const download = async () => {
    if (!selected) return;
    setBusy("export"); setError(null);
    try {
      const response = await fetch(`/api/packaging/${selected.id}/export`,{signal:AbortSignal.timeout(70000)});
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Could not prepare the concept pack. Check status and try again.");
      }
      const href = URL.createObjectURL(await response.blob()); const link=document.createElement("a"); link.href=href; link.download=`${selected.brief.productName}-${selected.direction}.zip`; link.click(); setTimeout(()=>URL.revokeObjectURL(href),1000);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not export this concept."); }
    finally { setBusy(null); }
  };
  const select = (id: string) => { setSelectedId(id); setFeedback(""); setCompare(false); navigate("refine"); };
  const ready = selected?.job?.status === "succeeded" && Boolean(selected.job.outputUrl);
  const copyToDraft = () => {
    if (selected) adopt({ ...selected.brief, palette: [...selected.brief.palette] }, "Saved brief copied to your draft. Changes apply to a new concept set, not existing concepts.");
  };
  const conceptTile = (concept: PackagingConceptView) => <article className="packaging-concept" key={concept.id}>
    <button className="packaging-concept-select" onClick={() => select(concept.id)} aria-label={`Review ${concept.brief.productName}, ${concept.direction}, revision ${concept.revision}`}>
      {concept.job?.outputUrl ? <img src={concept.job.outputUrl} alt={`${concept.brief.productName}: ${concept.direction} packaging concept`} /> : <span className="packaging-concept-placeholder">{statusLabel(concept)}<span className="hint">Your request is saved.</span></span>}
      <span className="packaging-concept-caption"><strong>{PACKAGING_DIRECTIONS.find(d => d.id === concept.direction)?.name}</strong><span>{statusLabel(concept)}{concept.revision > 0 ? ` · Revision ${concept.revision}` : ""}</span><span className="packaging-review-label">Review concept</span></span>
    </button>
  </article>;
  return <div className="studio-app packaging-app">
    <a className="skip-link" href="#packaging-workspace">Skip to packaging workspace</a>
    <WorkspaceNav current="packaging" />
    <main id="packaging-workspace" className="packaging-main" tabIndex={-1}>
      <div className="packaging-page-heading"><h1>Packaging</h1><span className="packaging-count">{summary}</span></div>
      <nav className="packaging-task-nav" aria-label="Packaging workflow">
        {(["brief", "concepts", "refine"] as const).map((entry, index) => <button key={entry} type="button" aria-current={view === entry ? "step" : undefined} aria-controls="packaging-view" disabled={entry === "refine" && !selected} onClick={() => navigate(entry)}><span className="packaging-task-number" aria-hidden="true">{index + 1}</span>{entry === "brief" ? "Brief" : entry === "concepts" ? "Concepts" : "Refine"}</button>)}
      </nav>
      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">{notice ? `${notice} ${summary}` : summary}</p>
      {connectionError && <div className="packaging-connection notice notice-error" role="alert"><p>{connectionError}</p><button className="button button-secondary" onClick={() => void refresh()}>Check status</button></div>}
      {live?.reason === "invite-required" && <div className="packaging-access"><p>Enter your invite code to generate. Your brief and saved work remain available.</p><InviteForm onUnlocked={() => void refresh()} /></div>}
      {live && !live.live && live.reason !== "invite-required" && <p className="notice">{live.message}</p>}
      <section className="packaging-view" id="packaging-view" aria-labelledby="packaging-view-heading">
        <div className="packaging-view-heading">
          <div><h2 id="packaging-view-heading" ref={viewHeading} tabIndex={-1}>{view === "brief" ? "Your brief" : view === "concepts" ? "Explore the directions" : selected ? `${PACKAGING_DIRECTIONS.find(d => d.id === selected.direction)?.name}${selected.revision ? ` / Revision ${selected.revision}` : ""}` : "Refine a concept"}</h2><p>{view === "brief" ? "Import a source, then review the essentials. No product photo required." : view === "concepts" ? collection ? `${collection.brief.brandName} · ${collection.brief.productName} · ${PACKAGING_FORMATS[collection.brief.format]}` : "Your packaging directions will appear here." : selected ? `${selected.brief.brandName} · ${selected.brief.productName} · ${PACKAGING_FORMATS[selected.brief.format]}` : "Choose a direction from Concepts."}</p></div>
          {view === "concepts" && collections.length > 1 && <label className="field packaging-collection-picker">Saved brief<select className="input" value={collection?.key} onChange={e => { const group = collections.find(c => c.key === e.target.value); if (group) { setSelectedId(group.concepts[0].id); setFeedback(""); } }}>{collections.map((group, index) => <option value={group.key} key={group.key}>{group.brief.brandName} · {group.brief.productName} ({new Date(group.concepts[0].createdAt).toLocaleDateString()}) · {index + 1}</option>)}</select></label>}
          {view === "refine" && ready && <button className="button button-secondary packaging-download" disabled={Boolean(busy)} onClick={() => void download()}>{busy === "export" ? "Preparing…" : "Download concept pack"}</button>}
        </div>
        {notice && <p className="notice packaging-notice">{notice}</p>}
        {view !== "refine" && error && <p className="notice notice-error" role="alert">{error}</p>}
        {!historyLoaded ? <div className="packaging-loading" aria-label="Loading saved workspace"><div /><p>Loading your workspace…</p></div> : view === "brief" ? <>
          <div className="packaging-brief-layout">
            <div className="packaging-brief-editor">
              <details className="packaging-import" open={!brief.brandName}>
                <summary>{brief.brandName ? "Import another source" : "Start with a website or client brief"}</summary>
                <form onSubmit={event => { event.preventDefault(); void importWebsite(); }}>
                  <label className="field" htmlFor="packaging-url">Brand website</label>
                  <div className="packaging-import-form"><input id="packaging-url" className="input" value={url} onChange={e => setUrl(e.target.value)} placeholder="yourbrand.com" inputMode="url" maxLength={300} /><button className="button button-secondary" disabled={Boolean(busy) || !url.trim()}>{busy === "website" ? "Importing…" : "Import website"}</button></div>
                </form>
                <div className="packaging-markdown-import"><span className="hint">Have a client brief?</span><button id="upload-packaging-brief" className="button button-secondary" type="button" disabled={Boolean(busy)} onClick={() => fileInput.current?.click()}>Upload Markdown brief</button></div>
                <input ref={fileInput} type="file" accept=".md,text/markdown,text/plain" className="visually-hidden" tabIndex={-1} onChange={importMarkdown} aria-label="Client brief Markdown file" />
              </details>
              <BriefEditor brief={brief} colors={colors} busy={Boolean(busy)} live={Boolean(live?.live)} onChange={update} onColors={value => { setColors(value); update("palette", value.split(/[,\s]+/).filter(Boolean)); }} onReference={uploadReference} />
            </div>
            <aside className="packaging-brief-guide" aria-label="What happens next"><h3>One brief, three perspectives.</h3><p>Review the essentials. Each direction explores the same product with a different design approach.</p><ol>{PACKAGING_DIRECTIONS.map(direction => <li key={direction.id}><strong>{direction.name}</strong><span>{direction.description}</span></li>)}</ol><p className="hint">Your draft is saved in this browser. Editing it creates inputs for a new set; saved concepts keep their original brief.</p>{concepts.length > 0 && <button className="button button-secondary" onClick={() => navigate("concepts")}>Back to saved concepts</button>}</aside>
          </div>
          <div className="packaging-brief-action"><div><p>{live?.live ? `${live.remaining?.scene ?? live.limits.scene} image runs available · This set uses 3` : live?.reason === "invite-required" ? "Enter your invite above to generate." : live?.message || "Checking generation access…"}</p>{!valid && <p className="hint">{validationMessage}</p>}</div><button id="generate-packaging" className="button" type="button" disabled={!valid || Boolean(busy) || !live?.live} onClick={() => void generate()}>{busy === "generate" ? "Saving concepts…" : "Generate three concepts"}</button></div>
        </> : view === "concepts" ? collection ? <>
          <div className="packaging-concepts-toolbar"><p>Choose a direction to inspect, refine and export.</p><button className="link-button" onClick={() => void refresh()}>Check status</button></div>
          <div className="packaging-direction-grid">{collection.directions.map(conceptTile)}</div>
          <div className="packaging-collection-footer"><details className="packaging-disclosure-group"><summary>Saved brief for these concepts</summary><p className="hint">This snapshot stays with the concepts. Draft changes apply only to a new set.</p><SavedBrief brief={collection.brief} /></details><button className="button button-secondary" onClick={copyToDraft}>Edit brief for a new set</button></div>
          <details className="packaging-history"><summary>Version history <span>{collection.concepts.length} saved</span></summary><div className="packaging-history-groups">{PACKAGING_DIRECTIONS.map(direction => <section key={direction.id}><h3>{direction.name}</h3>{collection.concepts.filter(c => c.direction === direction.id).map(concept => <button className="packaging-history-row" key={concept.id} onClick={() => select(concept.id)}>{concept.job?.outputUrl && <img src={concept.job.outputUrl} alt="" loading="lazy" />}<span>{concept.revision ? `Revision ${concept.revision}` : "Original concept"}<small>{statusLabel(concept)} · {new Date(concept.createdAt).toLocaleString()}</small></span></button>)}</section>)}</div></details>
        </> : <div className="packaging-empty"><h3>Your first directions start with a brief.</h3><p>Import a website or Markdown file, review the product details, then generate three concepts.</p><button className="button" onClick={() => navigate("brief")}>Go to brief</button></div> : selected ? <>
          <div className="packaging-review-layout">
            <div className="packaging-artwork">
              <div className="packaging-artwork-toolbar"><span>{statusLabel(selected)}</span>{ready && <a className="link-button" href={selected.job!.outputUrl!} target="_blank" rel="noreferrer">Inspect full size</a>}</div>
              {compare && parent?.job?.outputUrl && <p className="hint">Comparing with the previous version. Each image can be opened at full size.</p>}
              <div className="packaging-artwork-images" data-compare={compare && Boolean(parent?.job?.outputUrl)}>
                {compare && parent?.job?.outputUrl && <figure><img src={parent.job.outputUrl} alt={`${parent.brief.productName}, previous version`} /><figcaption>Previous version {parent.revision > 0 ? `· Revision ${parent.revision}` : "· Original"}<a className="link-button" href={parent.job.outputUrl} target="_blank" rel="noreferrer">Inspect previous</a></figcaption></figure>}
                <figure>{selected.job?.outputUrl ? <img src={selected.job.outputUrl} alt={`${selected.brief.productName}, ${selected.direction}${selected.revision ? ` revision ${selected.revision}` : " original concept"}`} /> : <div className="packaging-artwork-pending"><div className="packaging-image-skeleton" aria-hidden="true" /><p>{statusLabel(selected)}</p><p className="hint">{pending(selected) ? "You can leave this page. Your saved request continues in the background." : "Review the message beside this concept to continue."}</p></div>}<figcaption>{selected.revision ? `Revision ${selected.revision}` : "Original concept"}{compare ? " · Selected version" : ""}</figcaption></figure>
              </div>
            </div>
            <aside className="packaging-inspector" aria-label="Selected concept controls">
              {error && <p className="notice notice-error" role="alert">{error}</p>}
              {(selected.submissionError || selected.job?.errorMessage || selected.job?.processing?.message) && <p className="notice notice-error" role="alert">{selected.submissionError || selected.job?.errorMessage || selected.job?.processing?.message}</p>}
              {ready ? <div className="packaging-refinement-form"><h3>Refine this concept</h3><p className="hint">Uses this image and its saved brief. Your current draft is separate.</p><label className="field" htmlFor="packaging-feedback">What would you change?<textarea id="packaging-feedback" className="input" value={feedback} onChange={e => setFeedback(e.target.value)} maxLength={2000} rows={4} placeholder="Keep the layout, use a deeper green, and make the product name larger." /></label><p className="hint">{live?.live ? `${live.remaining?.scene ?? live.limits.scene} image runs available · Uses 1 run` : live?.message || "Checking generation access…"}</p><button className="button" disabled={Boolean(busy) || !feedback.trim() || !live?.live} onClick={() => void refine()}>{busy === "refine" ? "Saving revision…" : "Generate refinement"}</button><p className="hint">The original concept is kept.</p></div> : <div><h3>{pending(selected) ? "Your concept is on its way" : "This concept needs attention"}</h3><p className="hint">{pending(selected) ? "Status updates automatically. Refinement and export unlock when the image is ready." : "A new attempt uses one image run. Saved attempts remain in history."}</p></div>}
              {(!selected.job || !TERMINAL_STATUSES.includes(selected.job.status)) && <button className="button button-secondary" disabled={Boolean(busy) || !live?.live} onClick={() => void resume(selected.id)}>Resume this concept</button>}
              {selected.job && ["failed", "expired", "canceled"].includes(selected.job.status) && <button className="button button-secondary" disabled={Boolean(busy) || !live?.live} onClick={() => void regenerate()}>Generate this direction again</button>}
              {parent && <div className="packaging-parent-controls">{ready && parent.job?.outputUrl && <label className="packaging-compare-toggle"><input type="checkbox" checked={compare} onChange={e => setCompare(e.target.checked)} />Compare with previous version</label>}<button className="link-button" onClick={() => select(parent.id)}>View parent concept</button></div>}
              {selected.feedback && <details className="packaging-disclosure-group"><summary>Requested changes</summary><p>{selected.feedback}</p></details>}
              <details className="packaging-disclosure-group"><summary>Saved brief</summary><SavedBrief brief={selected.brief} /><button className="link-button" onClick={copyToDraft}>Edit brief for a new set</button></details>
              <details className="packaging-disclosure-group"><summary>Versions of this direction <span>{collection?.concepts.filter(c => c.direction === selected.direction).length ?? 1}</span></summary><div className="packaging-version-list">{collection?.concepts.filter(c => c.direction === selected.direction).map(concept => <button className="packaging-history-row" aria-pressed={selected.id === concept.id} key={concept.id} onClick={() => select(concept.id)}>{concept.job?.outputUrl && <img src={concept.job.outputUrl} alt="" loading="lazy" />}<span>{concept.revision ? `Revision ${concept.revision}` : "Original concept"}<small>{selected.id === concept.id ? "Selected · " : ""}{statusLabel(concept)} · {new Date(concept.createdAt).toLocaleDateString()}</small></span></button>)}</div></details>
              <p className="hint packaging-production-note">AI-generated visuals for concept review. Check text, structure and manufacturing requirements before production. The download includes the PNG, brief and generation details.</p>
            </aside>
          </div>
          <div className="packaging-direction-strip" aria-label="Other directions in this brief">{collection?.directions.map(concept => <button key={concept.id} aria-pressed={concept.direction === selected.direction} onClick={() => select(concept.id)}>{concept.job?.outputUrl && <img src={concept.job.outputUrl} alt="" loading="lazy" />}<span>{PACKAGING_DIRECTIONS.find(d => d.id === concept.direction)?.name}<small>{concept.direction === selected.direction ? "Selected direction" : statusLabel(concept)}</small></span></button>)}</div>
        </> : <div className="packaging-empty"><h3>Choose a concept to refine.</h3><button className="button" onClick={() => navigate("concepts")}>View concepts</button></div>}
      </section>
    </main>
  </div>;
}
