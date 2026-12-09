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
- The catalog's hand-authored protection path remains separate. No model checkpoint, workflow JSON or spend guard was changed.

## Verification

The initial mask repair reprocessed both reported saved renders from their original model output and alignment. Its sampled blank foil and highlight regions were byte-identical to the model render; the old restoration had changed those regions substantially. The protected-detail structure score was approximately 99.85%. This score is supporting evidence, not a guarantee of visual quality or alignment. Subsequent annotated review identified separate contour and exposure defects described below.

119 application tests pass, including mixed foil/text polarity, broad lighting and detached-fragment rejection, cutout and selection boundaries, small punctuation, removal of shifted model lettering, legacy asset refresh, alpha preservation, contour correction, exposure and antialiased ink transfer. Browser checks confirm finished creatives refresh with GET only, preserving approvals and edited copy. Typecheck and production build pass.

Run the browser regression against a running local app with `npx tsx scripts/check-restored-history.ts http://localhost:3000`. It uses synthetic saved history, intercepts status reads and blocks API writes. The persistence gate waits for state hydration, including React's development effect replay, before writing browser storage.

`npx tsx scripts/check-label-editor.ts http://localhost:3000` checks threshold and box edits, saved coverage, saving and renewed confirmation. It intercepts mask saves and blocks all other writes, so no real uploads or generations occur. A separate private browser check reuses the reported pouch and wider selection from the second screenshot: blank foil and both sampled broad highlights have zero selected pixels in the editor preview.

Both affected saved jobs were repaired in the preview store on December 9, with private backups of their job records and the prior product mask. The new files were read back and verified against the local corrected images. The original model outputs and previous restorations remain available.

The saved-case inputs and before/after images remain private diagnostic artifacts rather than repository fixtures. No additional model generations were used for this correction.

## Follow-up: annotated band edges and dark label

The side fringes were already present in the model output. The uploaded PNG had a valid product alpha mask, with saturated red RGB hidden at alpha 1/255 near the band. Sending that image through background removal again promoted those pixels to near-opaque alpha (for example, 253/255), contaminating the packshot supplied to scene generation.

- Native cutouts now reuse their original transparency without a provider call. Segmentation of other uploads cannot increase the original alpha. Legacy cutouts repair from the immutable uploaded photo; previous derived cutouts are retained under content-based backup names. Cutout and packshot URLs change when migrated.
- Uploaded Scene finishing reconstructs only a narrow matte contour using foreground and scene samples. Where original and rendered edges coincide, original transparency constrains protrusions. Displaced contours cannot punch holes in the rendered subject. Distant scene pixels remain unchanged.
- A bounded source-relative exposure lift brings a darkened product toward its reference while retaining hue and highlights. Source ink is no longer dimmed with the dark pouch material. Antialiased print is separated from its source material before transfer, avoiding a bright gold rim around dark letters.

The annotated case was checked at full size and with enlarged left/right crops. The measured red-fringe pixels in the two marked edge regions fell from 9 to 0. Mean luminance in the marked upper-label region increased from 27.70 to 40.54 (46.3%); distant scene pixels were unchanged. The final protected-detail structure score is about 99.68%. Both affected saved results are repaired with prior output files and raw model images retained, without additional generations.

New alpha tests block all provider fetches. They cover ready-on-upload transparent products, legacy migration and nearly invisible colored RGB. Finishing tests cover contour protrusions, displaced contours, background preservation, bright-product preservation, legible white print, dark ink and source-material halos. No new live model sample was needed or performed; broader photographic and camera-angle cases still require visual review.
