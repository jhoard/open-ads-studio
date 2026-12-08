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

Inherit the existing graphite canvas, Geist interface type, lime action color, bordered fields and left navigation. The first viewport identifies Packaging concepts, accepts URL/Markdown, and shows the reviewed brief and next action without a marketing hero. Editing stays in the left work area; generated images lead the right area. Three directions are named before spending credits. Selecting an image reveals revision and export controls. Empty, submitting, running, paused, failed, successful and historical states are explicit. Mobile stacks controls and results without horizontal scrolling. Reduced motion retains all state information.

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
