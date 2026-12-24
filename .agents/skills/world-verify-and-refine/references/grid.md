# Verify an oblique map reconstruction

Use the [survey baseline](../../world-build-test-dataset/references/survey.md) and [calibrated projection](../../world-create-service/references/reconstruction.md). Report errors for each cell, each building area, and the campus as a whole. Keep the same cameras and samples when comparing versions. Render the actual scene and keep a separate geometry check with materials removed. Check first-person views against photos independently of the color score. Keep the worst cells, causes of failures, obstructions, and gaps in coverage.

- Fix the version, lighting, time, resolution, and view. Sample the real WebGL frame with the UI hidden. Identify shared source material and which data you used for measurement or independent validation. Keep the reference image, full base map, and patches derived from differences off the test canvas.
- Zhangzhou's color score is `1 − mean(abs(rendered RGB − reference RGB)) / 255`. Use signed or floating-point arithmetic. Compare unrounded values per cell. Report structural similarity (SSIM), buildings and roofs, outlines, and real gameplay views separately. Large backgrounds can inflate the color score. When raising a threshold, change only the threshold and keep the old report and sample IDs.

## Check each arrival point

- Use the game's arrival function to obtain eye height, direction, and field of view. Record paths forward, backward, and through nearby passages. After changing floors, steps, or cameras, check the support underfoot against the visible contact surface.
- Check at least one actual gameplay view per place. Confirm stable footing first. Look for trunks, canopies, rails, and buildings blocking the view ahead. Replay with two seeds. Give each planted area its own seed so road changes affect only nearby plants. See the [walking tests](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/journey.test.ts).
- On a phone, open the map directory and check whether covered markers with the same names remain in the accessibility tree. Select entries by meaningful roles and names. Avoid depending on element order. Complete at least one trip to a landmark and back in iOS Safari.

## Inspect thin railings and individual buildings

Read visible part IDs from a fixed view with antialiasing off. Compute color error from a second image with normal antialiasing, the same size, and the same projection. The ID buffer only identifies which building owns a pixel. For buildings across tiles, count pixels so a small corner carries less weight than a whole wall. Score buildings and upward-facing roof tiles separately. Missing parts can fall outside the ID buffer, so always keep the full-tile check. Review all registered IDs, wings with no pixels, worst samples, and the pixel-weighted score. See [pixel ownership](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/geometry_scores.py).

If thin railings or window frames vanish in center samples, compare the share of visible parts first. Shift the calibration camera by less than one pixel. Try the center plus four symmetric offsets. For each ray, look up its actual subpixel position in the survey set one level down. Group samples by physical face before choosing materials. Never interpolate part or class IDs between pixels. Keep the acceptance camera fixed. Vary sample count and panel size separately. Record structural scores, the lowest building score, download size, and GPU memory. Smaller panels can fall between samples more often.

For IDs stored in three 8-bit color channels and addressed through single-precision floats, assert that the last ID is below 2²⁴ before startup. Check the device's maximum texture size as well. Split the table or change local panel density if needed. For many short runs, pack the class and short length into one byte. Follow a maximum-length marker with a variable-length integer. After changing the encoding, compare the full decoded sequence and repeat the fixed views. Report request count, bytes transferred, and expanded GPU size separately.

## Check tree cover, shorelines, and map labels

- If woodland has a high color score and a low structural score, inspect bright crown edges, shade, and the forest boundary separately. At the lower survey level, use the difference between fine nearby detail and the local average to help classify cover. Separate water, roofs, and walkable ground so roof projections do not become paving. Anchor water ripples and crown textures in world coordinates. Reserve the highest zoom level for review. Check SSIM, edge F1, and the worst cell together. Related levels alone cannot establish a match to the real site.
- Once the overview renders correctly, check the interactive UI. Measure marker overlap in screen coordinates on first appearance, when anchors flip above or below a marker, and during pinch zoom. Use the actual displayed bounds for layout. A screenshot taken after movement stops can miss brief overlap during a transition. See the [touch checks](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/game.e2e.ts).

## Keep review files small

HTTP 413 means that a server along the request path rejected a body that was too large. Identify whether the failed request was a model request, a browser asset request, or an application upload. Check the gateway logs and limits for that path. The status alone does not identify the game server as the cause.

Keep full-size evidence locally. Read metrics, coordinates of anomalies, and a few crops first. For side-by-side review, use Pillow to make a [JPEG contact sheet](../scripts/preview.py) with a byte limit. Here `work` points to the local review directory. Images are numbered in argument order. Use a fresh output path.

```sh
python3 .agents/skills/world-verify-and-refine/scripts/preview.py \
  --bytes 180000 --out "$work/compare.jpg" \
  "$work/first/gate.png" "$work/next/gate.png"
```

The default local review budget is 180,000 bytes with up to 12 frames per sheet. Base64 increases size by about 1.33 times, and the full request also includes past text and images. Avoid repeatedly adding original frames, encoded strings, or full logs to a conversation. Keep notes for resuming and paths to evidence. Start a shorter context if needed. Always compare exact pixels using the originals.

## Review each cell offline

Run `bun run test:grid` in the Zhangzhou service. Preserve the relative paths between the output directory and the map cache. Open `review.html` in that directory locally. Use arrow keys to browse by score and drag the divider on the overlay to compare views. Run `bun run test:review <output-directory>` to check image decoding, crops by coordinate, wing filters, and threshold counts for every cell. See the [report index](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/grid_report.py) and [offline browser check](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/verify-review.mjs). Leave building scores empty on open land. Keep original evidence local. Send only statistics and a limited number of thumbnails to the model.
## Evolution contract

Record the conditions, steps, and verification status for each finding. Keep private task notes in the local goal directory. Separate ideas awaiting tests from proven methods. Update the relevant World guide after an independent retest shows a measurable improvement or confirms a stable safety or operating constraint. In the [maintenance log](reconstruction-history.md), record the trigger, change, evidence, scope, and when to revert. Repeat the relevant checks before relying on the result again. This skill grants no extra permissions.
