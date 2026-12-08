# Packaging concepts workflow

Scope approved in chat: a website URL or Markdown brief produces three distinct packaging directions, with selection, refinement and export. This extends the existing studio in its neutral dark visual system. The packaging workspace is an Operate surface, at /packaging, reachable from the product-ad studio.

## Implementation plan

1. Import website brand details through the existing guarded extractor, or parse a Markdown client brief. Let the user review product, format, audience, copy, palette, typography and constraints. Keep source text with the snapshot.
2. Support folding carton, stand-up pouch and bottle. Optional reference image, with private upload and validation. No existing product photo is required.
3. Submit three named directions: Essential, Expressive and Material. Each is a distinct composition and material treatment, using the same brief. Use Qwen-Image-Edit 2509 on a blank canvas, or the reference image. No closed model or partner node.
4. Persist each concept and its immutable brief before a durable submission worker starts. Stable request IDs and provider idempotency keys protect retries. Every concept and revision consumes one guarded image run. Honor invite codes, daily limits and fail-closed storage/provider errors.
5. Refine a selected successful concept using its image plus edit instructions. Preserve the parent and its brief. Provide server-backed visitor history, state/error recovery and background finishing.
6. Export the selected PNG plus Markdown/JSON brief, design direction, revision instructions and disclosure/provenance as a ZIP. Concept visuals are not production dielines or guaranteed exact typography.
7. Test parsing, validation, ownership, idempotent admission, cap refusal and prompt lineage. Verify the browser import-to-export flow, failures, refresh, mobile and a capped live preview run. Preserve the existing ad studio and production configuration.

## Surface contract

Inherit the existing graphite canvas, Geist interface type, lime action color, bordered fields and left navigation. The first viewport identifies Packaging concepts, accepts URL/Markdown, and shows the reviewed brief and next action without a marketing hero. Editing stays in the left work area; generated images lead the right area. Three directions are named before spending credits. Selecting an image reveals revision and export controls. Empty, submitting, running, paused, failed, successful and historical states are explicit. Mobile stacks controls and results without horizontal scrolling. Reduced motion retains all state information.
