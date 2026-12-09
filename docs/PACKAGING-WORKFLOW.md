# Packaging concepts workflow

Scope approved in chat: a website URL or Markdown brief produces three distinct packaging directions, with selection, refinement and export. This extends the existing studio in its neutral dark visual system. The packaging workspace is an Operate surface, at /packaging, reachable from the product-ad studio.

## Implemented workflow

1. Import website brand details through the existing guarded extractor, or parse a Markdown client brief. Let the user review product, format, audience, copy, palette, typography and constraints. Keep source text with the snapshot.
2. Support folding carton, stand-up pouch and bottle. Optional reference image, with private upload and validation. No existing product photo is required.
3. Submit three named directions: Essential, Expressive and Material. Each is a distinct composition and material treatment, using the same brief. Use Qwen-Image-Edit 2509 on a blank canvas, or the reference image. No closed model or partner node.
4. Persist each concept and its immutable brief before a durable submission worker starts. Stable request IDs and provider idempotency keys protect retries. Every concept and revision consumes one guarded image run. Honor invite codes, daily limits and fail-closed storage/provider errors.
5. Refine a selected successful concept using its image plus edit instructions. Preserve the parent and its brief. Provide server-backed visitor history, state/error recovery and background finishing.
6. Export the selected PNG plus Markdown/JSON brief, design direction, revision instructions and disclosure/provenance as a ZIP. Concept visuals are not production dielines or guaranteed exact typography.
7. Test parsing, validation, ownership, idempotent admission, cap refusal and prompt lineage. Verify the browser import-to-export flow, failures, refresh, mobile and a capped live preview run. Preserve the existing ad studio and production configuration.

## Surface contract

Inherit the graphite canvas, Geist interface type, muted lime action color and bordered native controls. Both studios share a compact top switcher. Packaging has Brief, Concepts and Refine views. Brief groups essential product details and discloses optional requirements, with generation available in a sticky action area. Concepts shows one latest version per direction, with saved briefs and compact version history beneath. Refine keeps a large selected image beside its controls, full-size inspection and parent comparison. Draft edits apply to a new set; selected concepts retain their immutable source brief. Mobile opens existing concepts directly and stacks selected artwork and controls without the draft above them. Empty, submitting, running, paused, failed, successful and historical states are explicit. Keyboard focus remains visible; completion is announced without moving focus. Reduced motion retains all state information.

## UI revision, December 8, 2026

The user approved all five independent critique findings across both studios and the Brief / Concepts / Refine structure. The revision adds a focused image review surface, compact history grouped by saved brief and direction, explicit draft-versus-snapshot semantics, mobile task views, visible keyboard focus, completion announcements and shared navigation. Product ads keeps its existing five-stage workflow, with a smaller mobile task strip and run allowances near generation.

103 application tests and typecheck pass. Browser checks at 1440, 900 and 390 pixels covered view navigation, real saved images, parent comparison, draft preservation, Markdown import, focus and overflow. Intercepted requests verified that a refinement sends its parent ID without the edited draft, a new set submits three unique direction requests, and completion polling does not steal focus. Those submission checks used browser stubs and spent no image runs. Hosted verification uses the existing four real outputs and a fresh export; no new model generation is needed for the UI change.

## Verification, December 7, 2026

The feature is on `feat/packaging-concepts`. No production deployment or merge to `main` was performed for this work.

- 100 application tests, typecheck and production build passed. Dependency audit reported zero vulnerabilities; secret scanning passed.
- A hosted website import returned Cxmmunity brand details. A separate Markdown coffee brief populated the editable form. Reference upload and removal worked without a generation call.
- Three real Comfy Cloud concepts completed after the browser was closed. The Essential, Expressive and Material directions produced distinct carton visuals. A selected Essential concept then completed an image-conditioned refinement with its parent retained.
- The downloaded ZIP contained the PNG, `brief.md`, `brief.json`, `direction.json`, `prompt.txt`, `provenance.json` and `DISCLOSURE.txt`. Lineage and the open-weights provenance flag were checked.
- Exactly four live image runs were used: three initial concepts and one refinement. A status recovery and replay of the same accepted request did not consume another run or create another concept.
- Injected status failure recovered through Check status. Incomplete and malformed browser drafts restored safely. Mobile at 390 pixels had no horizontal overflow. Browser checks reported no page errors.
- A different visitor saw no history and received 404 for another visitor's image/export and 422 when attempting to refine their concept.

The live check covered carton generation and refinement. Pouch and bottle are supported prompt formats but have not been separately sampled live. Model-rendered lettering and shape changes remain approximate: the refinement preserved the general design but opened a flap and did not follow every text instruction exactly. A designer must review generated packaging before using it beyond concept presentation.

## Designer test instructions

1. Open the supplied preview link, keeping its access query parameter. If an invite field appears, use the invite supplied by the app owner.
2. Import a brand website or upload a Markdown client brief. Review the product, format, required copy, palette and constraints. Add a reference image if useful.
3. Generate the three concepts and wait for their status to become Ready. You may close the tab and return using the same browser and link.
4. Select one concept, request a specific change, and generate a refinement. Compare it with View parent concept.
5. Download the concept pack. Report the direction, requested change, visible result and any error text. If status checking fails, use Check status or Resume request before generating new work.

Preview history belongs to the visitor's browser identity. Another browser or device starts with separate history. The shared daily cap may limit further tests; each new set costs three image runs and each refinement costs one.

## Edge and lighting correction, December 9

Transparent references are safely composited before model upload. Each new concept or revision retains its raw render and runs a BiRefNet matte step for narrow edge cleanup and bounded shadow correction. The generated design is preserved; reference artwork is not pasted over it. Exports include the finished image and its finishing provenance. A live pouch concept using a transparent reference completed through finishing and ZIP export; retry retained the same request without another generation. See [media quality and validation](MEDIA-QUALITY.md).
