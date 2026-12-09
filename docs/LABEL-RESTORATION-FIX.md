# Label restoration: foil and lighting patches

The December 9 report showed hard-edged material patches beneath a pouch's foil flavor band and above its logo. The two affected Linen ritual runs had clean model outputs. Restoration introduced the artifacts.

## Cause

The original upload mask compared an entire label box with one border luminance. A box containing dark fabric, white text, gold lettering and foil classified the bright band and lighting highlights as protected detail. Dark lettering within the foil became holes in the mask. The compositor then copied those false-positive regions and a six-pixel source margin into a differently lit render.

A high label-match score did not detect the visual defect: it measures similarity within the chosen mask and does not establish that the mask contains only lettering.

## Change

- The shared browser/server mask uses local background and stroke contrast for light and dark ink. It excludes broad material boundaries and weak isolated texture while retaining strong punctuation. Edge growth stays inside the product cutout.
- Uploaded Scenes clear nearby generated ink using a local estimate of the render's own material. They paste the source glyphs without the old source-face margin. Confirmed detail remains opaque; feathering occurs outside it.
- Existing upload masks refresh before another Scene consumes a run. Version and content hash checks detect legacy writes as well as missing masks. Product previews include the mask hash in their cache key.
- Background estimation reads surrounding pixels outside a selection box, so cutting through a highlight or a printed stroke does not turn the box edge into a false image boundary. Version 3 refreshes previously saved masks before another Scene.
- Small detached fragments are excluded when other print groups are present, removing isolated corner reflections and foil-edge glints. A small isolated mark can still be deliberately protected with its own box. This remains a contrast heuristic, so the visible mask needs review for unfamiliar artwork.
- Editing boxes or the threshold clears protection confirmation. The visitor must save and confirm the current selection before continuing; coverage for an older saved mask is hidden while editing.
- Output and comparison URLs are versioned by file identity. Restored browser history reads finished job metadata once on reopening, preserving approvals and copy without resubmission.
- The catalog's hand-authored protection path remains separate. No model, workflow, provider or spend guard was changed.

## Verification

Both reported saved renders were reprocessed from their original model output and alignment. The sampled blank foil and highlight regions are byte-identical to the clean model render after repair; the old restoration changed those regions substantially. The protected-detail structure score is approximately 99.85%. This score is supporting evidence, not a guarantee of visual quality or alignment.

111 application tests pass, including mixed foil/text polarity, broad lighting and detached-fragment rejection, cutout and selection boundaries, small punctuation, removal of shifted model lettering, legacy-mask refresh and cache identity. A browser check confirms finished creatives refresh with GET only, preserving approvals and edited copy. Typecheck and production build pass.

Run the browser regression against a running local app with `npx tsx scripts/check-restored-history.ts http://localhost:3000`. It uses synthetic saved history, intercepts status reads and blocks API writes. The persistence gate waits for state hydration, including React's development effect replay, before writing browser storage.

`npx tsx scripts/check-label-editor.ts http://localhost:3000` checks threshold and box edits, saved coverage, saving and renewed confirmation. It intercepts mask saves and blocks all other writes, so no real uploads or generations occur. A separate private browser check reuses the reported pouch and wider selection from the second screenshot: blank foil and both sampled broad highlights have zero selected pixels in the editor preview.

Both affected saved jobs were repaired in the preview store on December 9, with private backups of their job records and the prior product mask. The new files were read back and verified against the local corrected images. The original model outputs and previous restorations remain available.

The saved-case inputs and before/after images remain private diagnostic artifacts rather than repository fixtures. No additional model generations were used for this correction.
