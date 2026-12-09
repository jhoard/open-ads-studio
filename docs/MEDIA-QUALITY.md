# Packaging and video finishing

The December 9 product-ad fixes also apply to new Packaging concepts and refinements, and to the three Product ads video recipes. Model choices remain Qwen-Image-Edit 2509, BiRefNet-general, LTX-2 and MiniMax H3 through the existing ComfyUI workflows.

## Packaging

- Transparent references and parent images are composited onto a neutral RGB ground before model upload. Hidden colors cannot reappear. Original uploaded references remain unchanged, including references saved before this fix.
- Both concepts and revisions checkpoint their raw image, then request one BiRefNet matte with a stable finishing key. The concept allowance and primary-image spend key remain unchanged. This adds an auxiliary segmentation step, as Product ads Scenes already use.
- Finishing repairs the narrow contour and gently lifts very dark product midtones. It preserves the newly generated artwork and does not paste a reference label onto a new design. Invalid mattes produce a visible failure with the raw render retained, rather than an indefinite spinner or unverified export.
- ZIPs contain the finished image. Provenance names the image and segmentation models and records the finishing version. The original render remains available through its owner-scoped job.

## Video

- First and last model keyframes use the same transparent-input protection.
- Cinemagraph carries the Scene's product and render mattes into frame finishing for contour cleanup and source-print restoration. One exposure curve, estimated on the first frame, is reused throughout the clip to avoid independent frame normalization.
- Reveal Draft (LTX-2) and Reveal Final (H3) bypass the provider graph's rectangular sleeve composite. Their post-step restores only sleeve print, leaving moving chocolate and surrounding material free to change. Their duration is retained; Cinemagraph keeps its existing holds and push-in.
- Placement uses actual decoded video dimensions and center crop. Rational frame rate, every decoded frame and optional audio are retained. Encoding and audio muxing are separate, preventing early audio termination or a dropped final frame in older FFmpeg builds. Silent clips remain silent.
- Source projections, ink, matte geometry and erasure masks are cached once per clip. Current frame colors and lighting are processed separately. The background worker owns finishing after the browser closes.

## Verification

127 application tests, typecheck and production build pass. Tests cover safe transparent inputs at each affected workflow binder, both Packaging stage lifecycles, stable retries, retained raw output on finishing failure, Reveal mask scope and rectangular-composite bypass. A real FFmpeg regression checks decoded frame count, rational rate, audio, silent video, legibility, contour cleanup and exposure stability. It passes with both system FFmpeg and the bundled installer binaries.

A five-second 768 by 1024 clip made from the reported pouch image finished all 120 frames in approximately 32 seconds locally; the existing hold/zoom pass took another 1.6 seconds. These are local performance measurements, not a hosting latency promise. No new video model generation was used.

Existing real Reveal clips were also processed: 97 unzoomed LTX-2 frames at 832 by 1088 and 25 fps, and 107 H3 frames at 768 by 1024 and 24 fps. First, middle and last decoded frames retained the moving area above the protected sleeve pixel-for-pixel before final encoding. The local finishing passes took about 28 and 27 seconds respectively. Finishing runs on the original provider output before any hold or zoom, rather than being reapplied to already transformed clips. This validates frame finishing on existing model output; it does not claim a new live video generation was sampled after the provider-graph change.

One live Packaging request using the original transparent pouch reference completed after the local key was replaced. The previous key pointed to a deleted workspace and failed before model submission. Recovery retained the same concept ID, models and spend key. The single Qwen-Image-Edit 2509 run completed, followed by BiRefNet finishing; the raw image was retained, the finished PNG was inspected, and its ZIP included both models and finishing provenance. Replaying admission returned the same concept without another generation. The replacement key is scoped to this feature branch's Preview environment as a secret, and the preview was rebuilt with it. Production credentials were not changed.

James subsequently supplied the corrected Espresso pouch source. It was saved as a separate uploaded product with its native RGB and alpha preserved, leaving the previous upload intact. One fresh Linen ritual Scene completed through Qwen and BiRefNet. Review exposed a thin leftover contour where source and rendered silhouettes differed slightly: cleanup had sampled removed product pixels as background. Background samples now lie outside both silhouettes, and cleanup covers both original and adjusted boundaries. The same raw render was reprocessed without another generation and inspected at the top seal, gold-band sides and base. The regression also verifies that a substantially displaced source edge cannot cut a hole into a rendered product. This shared boundary correction applies to stills, Packaging finishing and video frames.

These corrections prevent the identified alpha and compositing failures. Novel artwork, camera changes and model-rendered lettering still require visual review. Previously finished concepts and videos are retained rather than silently regenerated. The feature remains on the test branch, with production unchanged.
