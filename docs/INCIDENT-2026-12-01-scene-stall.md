# Scene stall: investigation and repair, December 1, 2026

James confirmed the Cxmmunity / CXM Tshirt run belonged to Mike. His Scene finished on Comfy Cloud in about 15 seconds on November 23, but the app kept showing running. The failure was in application finalization, not insufficient generation credits.

## Reproduced cause

Application job `192fa863-227d-4538-a540-004e99ddb777` references Cloud job `f51df723-1c07-410a-9f21-537bc66c026e`. The provider completed at 7:19:51 PM Pacific; the application's last update was 7:19:48 PM.

On December 1, a conditional write against Mike's actual saved record failed repeatedly with ETag mismatch. The private Blob GET returned a weak tag, `W/"..."`, while the origin metadata returned the strong tag, `"..."`. Compression of the larger JSON response caused the difference. The app passed the GET tag straight to Blob's `ifMatch` write, which rejected the claim to finish the image. A small diagnostic record had a strong tag and passed, explaining why the earlier isolated storage test missed it.

Requesting `Accept-Encoding: identity` returned the same strong version as origin metadata, and the conditional same-content write succeeded. The storage fix requests this representation rather than stripping the weak prefix or bypassing concurrency protection. The original November runtime logs expired, but the saved-record failure was reproduced before applying the repair.

## Changes

- Blob reads use identity encoding, so conditional writes use strong version tags.
- Durable Vercel Workflow runs advance uploads and Scene/video jobs independently of browser polling. Atomic start-hook tokens prevent overlapping workers. The Vercel project exposes system environment variables, as required by Workflow.
- The raw image and each submitted cutout ID are saved as checkpoints. Cutout retries use stable provider idempotency keys, and failed processing releases its claim. A crash with an unknown submission outcome cannot silently create another paid job; provider idempotency reuse rejects it and recovery pauses visibly.
- GET reads progress and starts a worker for a legacy record without one. POST Check status resumes the existing job. Successful provider jobs are never resubmitted as Scenes.
- Status requests have deadlines and visible errors. One creative's request cannot block updates to the others. Upload errors preserve the saved upload reference. Export downloads have a deadline too.
- Worker retries are bounded, and exhausted/long-running work pauses with an actionable message. Unexpected process termination can still leave a claim until its six-minute lease expires, after which the durable worker can retake it.
- Deployment exclusions now explicitly omit local runtime data, browser artifacts, environment files and build caches. An oversized preview upload was removed before testing the corrected deployment.

## Second issue: the original photo contains two views

Mike uploaded a single image containing the shirt's front and back side by side. The Scene model produced one shirt. The old silhouette fit then squeezed both source designs onto it. The resulting 97.2% label similarity score measured copied pixels, not correct placement, and did not establish visual fidelity.

The recovered output was visually rejected. A new fit check refuses scale distortion beyond 1.5:1, and the UI asks for one product from one angle, with front/back uploaded separately. Revalidating Mike's original job reused its existing Scene and cutout, submitted no additional models, and ended with a clear failed-restoration message and no final export. Its raw model render remains saved. Do not distribute `var/incident/mike-recovered-export.zip` or `cxmmunity-recovered-final.png`; they are diagnostic evidence of the rejected composite.

## Verification

Tested preview: https://open-ads-studio-jtmevs8rv-jhoards-projects.vercel.app

- 48 application tests pass, including strong ETag reads, download retry/claim release, checkpointed cutout submissions, bounded status requests, access-page responses, and the two-view distortion guard.
- Typecheck and the hosted Next.js build pass. Dependency audit reports zero vulnerabilities after adding Workflow and updating its transitive dependency overrides.
- Imported Cxmmunity Markdown through the browser, uploaded a front-view crop, and closed the browser immediately. Direct Blob inspection confirmed the upload finished without browser polling.
- Reopened the upload, drew and saved its protection box in the UI, confirmed protection, and submitted exactly one Scene. Closed the browser again. Direct Blob inspection confirmed job `a6c22858-28de-44dd-a3d3-589c9d36d60b` completed with final label similarity 98.9%. The single-view result was visually reviewed. This score does not guarantee exact placement for every product.
- Reopened saved browser state, injected a 503 status response, verified the visible error, and clicked Check status. Exactly one resume request and zero new generation requests occurred. Approved the recovered creative and downloaded the three-size ZIP through the UI, with no browser page errors.
- Verified ZIP integrity and its three PNGs, brand snapshot, disclosure and provenance. Artifact: `var/incident/verified-single-view-export.zip`. Screenshots: `output/playwright/recovery/`.
- Mike recovery required one new BiRefNet cutout of his existing render, but no new Scene. Live validation also used two upload cutouts (one composite-photo diagnostic and one front-view test), one new Scene and its finishing cutout. Existing spend caps remain enforced.

Production and main were not changed. The supported tester path is a single product view per input photo. This work does not implement multiple packaging concepts from a creative brief, multi-view alignment, or automatic garment design.

Code commit: `ccedd4e`. A seven-day share link for this exact preview was tested in a clean browser with no automation headers or Vercel login: the application and `/api/studio` both returned 200. The share token is intentionally omitted from repository documentation. It expires December 8, 2026 Pacific.
