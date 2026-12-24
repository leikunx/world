# Grid, coordinates, and evidence

## Undo the oblique projection

Zhangzhou's [survey coordinates](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/src/survey.ts) use an orthographic camera. On the map, u increases to the right and v increases downward. Local +X follows the main road toward the north campus, +Z points from the library to the gate, and Y is height. The origin is the midpoint of the library front. At z19 the scale is about 4 pixels per meter. The azimuth is −45° and the downward angle is about 35.264°. For this symmetric isometric view, use the following equations.

```text
u = u0 + s (x + z) / √2
v = v0 + s (z − x − 2y) / √6
x = ((u − u0) √2 − (v − v0) √6) / (2s) − y
z = ((u − u0) √2 + (v − v0) √6) / (2s) + y
```

Here, treating a 20 m roof as ground shifts its position by 20 m along each axis. A round trip through both transforms checks only the arithmetic. Verify the projection against the rectangular pool, parallel sections of the track, and the centerline from the gate to the library. Fit the origin, scale, and camera again for each site. Other projections need their own transforms.

## Build a repeatable test set

- Each row in the [sample list](../../../../services/world-xmu-zhangzhou/data/survey/grid.json) gives a relative row number and the first and last columns, both inclusive. Add the offsets to the origin to get global tiles. Use half-open pixel bounds and sample pixel centers at half-pixel offsets. Find the ground point at the center of the cell. Move back along the viewing ray to place the camera. Set the orthographic view's side length to the tile width in pixels divided by the scale. When rendering several cells together, keep the same pixel density and split at integer boundaries.
- The [local capture script](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/reference.py) checks the cache, PNG dimensions, source hashes, and full set of tiles first. Keep a read-only baseline. Review changed sources by hand before refreshing it so a regression stays visible. Include images in the game only when redistribution is allowed.
- Fix the version, lighting, time, resolution, and view. Sample the real WebGL frame with the UI hidden. Identify shared source material and which data you used for measurement or independent validation. Keep the reference image, full base map, and patches derived from differences off the test canvas.
- Zhangzhou's color score is `1 − mean(abs(rendered RGB − reference RGB)) / 255`. Use signed or floating-point arithmetic. Compare unrounded values per cell. Report structural similarity (SSIM), buildings and roofs, outlines, and real gameplay views separately. Large backgrounds can inflate the color score. When raising a threshold, change only the threshold and keep the old report and sample IDs.

## Calibrate an entrance from one photo

On the original image, mark the near eave corners and column tops on both sides, the base of the gatehouse in the middle distance, and the roof peaks and wall bases on distant buildings. Match each point to an actual model coordinate. Hold back at least one group of features for a later test shot. With only one wall, changes in focal length, camera position, and building width can mask each other.

1. Keep the photo's aspect ratio. Fix ground control points, symmetry between the two columns, and measured heights first. Take a separate portrait shot on a phone. Check the principal point first if the image was cropped.
2. Start with a plausible eye height and focal length. Minimize reprojection error at several depths. For a camera facing −Z with positive pitch looking up, use `d = camera Z − point Z`, `h = point height − eye height`, pitch `p`, and `q = d cos(p) + h sin(p)`. With principal point `(cx,cy)` and focal length `f` in pixels, project to `(cx + f x/q, cy − f (h cos(p) − d sin(p))/q)`. The 3D camera's vertical field of view is `2 atan(image height / (2 f))`. If the camera has yaw, transform the point to camera-relative horizontal coordinates first.
3. Compare the direction of errors on both sides of the new shot. If both near eaves move inward and the distant building has the right width, check column spacing. If near and far features drift together, check the camera position first. Record uncertainty and differences between photographic perspective and the oblique illustration. Keep the rest of the campus at its measured scale.
4. Turn slowly to both sides of the centerline and look for background seams. When the U coordinate of an equirectangular sky jumps from 1 to 0, implicit derivatives can select a mip level that is too coarse. For repeating U, correct `dFdx` and `dFdy` with `dx.x -= round(dx.x)` and `dy.x -= round(dy.x)` before sampling with `textureGrad`. Apply this only on the periodic axis. Repeat the original and adjacent angles to check the skyline and glass reflections.

## Check materials measured on individual parts

- Isolate the ground, 3D buildings, labels, and helper layers before calibration. Read back integer part IDs with antialiasing, tone mapping, and color conversion off. Check the actual drawing buffer size because mobile pixel limits can shrink the image. Use flat interpolation for high-precision integer IDs. Add assertions for bit width, texture dimensions, and unknown IDs.
- Classify ground cover on a lower-zoom survey set first. For visible roofs and facades, group observations in each part's local meter coordinates and map them to a shared, limited material palette. Leave the original materials on hidden faces. Check the part count, material version, and explicit unknown values at rebuild time. Measure again after changing outlines, floor counts, or part order. See [Zhangzhou panel sampling](../../../../services/world-xmu-zhangzhou/source-code/sculta/panels.mjs) and [classification](../../../../services/world-xmu-zhangzhou/source-code/sculta/finishes.py).
- To choose a projection plane, apply the inverse transpose of the scale matrix to the local normal. With positive scales and no shear, divide each normal component by its axis scale and compare absolute values. Using the original normal after flattening and widening a unit roof can squeeze the whole slope into a few rows of wall panels. Compare the same grid before and after. Inspect from the rear at an angle, from the side, and at ground level.
- Classify only authorized observations. Record the zoom levels, how the survey and acceptance sets are related, and usage rights. Different levels of the same illustration are highly correlated. Check independent photos, outlines, and ground access separately.
- Test batches with two predictable rows of different colors. OpenCV may return a row for a one-dimensional coordinate array when you expect a column. Reshape samples to N × 3 and assert that N equals the coordinate count. This prevents broadcasting from repeating a whole band of color.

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
python3 .agents/skills/knowledge-world-campus-reconstruction/scripts/preview.py \
  --bytes 180000 --out "$work/compare.jpg" \
  "$work/first/gate.png" "$work/next/gate.png"
```

The default local review budget is 180,000 bytes with up to 12 frames per sheet. Base64 increases size by about 1.33 times, and the full request also includes past text and images. Avoid repeatedly adding original frames, encoded strings, or full logs to a conversation. Keep notes for resuming and paths to evidence. Start a shorter context if needed. Always compare exact pixels using the originals.

## Check bridges, boardwalks, and streams under trees

1. Use ground elevations to convert the oblique map to a top view. Compare it with the collision surface. Trace both banks to establish continuous water. Then identify bridges, paths parallel to the shore, bridge ends, and shade. Raised decks shift along the viewing direction. Photos from behind and gaps in the trees can reveal whether streams connect.
2. Use the same cross sections for the deck mesh, rails, and foot height. Interpolate along the chord between adjacent sloped sections. Keep the underlying water or ground class. Keep trees off the deck and rails and out of the clearance at both ends. Check each end, the center, water on both sides, and front and rear wheels entering and leaving at an angle.
3. The navigation grid spacing may exceed the clear width between rails. Add explicit entry points at both ends and connect them to reachable nearby nodes. Use the actual collision checks on the deck and approaches. Test starting at midspan, approaching diagonally from the bank, and turning around. Compare the planned distance with the span plus both approaches. A reachable destination can still require a long detour. See the [six Zhangzhou bridges](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/bridges.test.ts).

## Review each cell offline

Run `bun run test:grid` in the Zhangzhou service. Preserve the relative paths between the output directory and the map cache. Open `review.html` in that directory locally. Use arrow keys to browse by score and drag the divider on the overlay to compare views. Run `bun run test:review <output-directory>` to check image decoding, crops by coordinate, wing filters, and threshold counts for every cell. See the [report index](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/grid_report.py) and [offline browser check](../../../../services/world-xmu-zhangzhou/source-code/frontend-web-ux/tests/verify-review.mjs). Leave building scores empty on open land. Keep original evidence local. Send only statistics and a limited number of thumbnails to the model.
