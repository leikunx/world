# Campus whitebox and full-color sandbox

Use one place directory and one coordinate system in meters for the walk and the overview. Visitors can check building locations in the whitebox, switch to a full-color sandbox at the same position, choose a view, and start walking. These steps work without Siming or Mingde source code.

## Define the area and evidence first

- Draw the campus boundary, entrances, exits, and requested surroundings on the base map. For a request such as “two blocks around campus,” trace actual streets and intersections. Record the boundary roads, directions, and included blocks. Distinguish two specific blocks from two rings of neighboring blocks around the campus. A distance buffer helps collect data but cannot establish coverage. If a river, railway, or missing road leaves a boundary unclear, mark your interpretation and the gaps. Check every boundary street, intersection, street-facing building, and connection to a gate. State where visitors can look and where they can walk.
- Follow the [route guide](scene.md) for control points, an independent distance, and heights. Give each place a stable ID, name and aliases, district, category, outline and inner rings, model anchor, ground viewpoints, and sources. Record separate evidence for the outline, ground level, building height, facade, walls, and street width. Show map IDs and original links in the details. Mark estimated heights as approximate and explain the estimate. Give inferred buildings local IDs. Label generated references separately from orthographic model views. Credit sources under their licenses and offer downloads of eligible map data.

## Switch models from one overview page

**Use `/sky-view` for all new links.** Read the path first and then `mode` before loading a model. On this path, only an explicit `mode=sandbox` opens the full-color sandbox. Without a mode, open the whitebox even when the link specifies a place, gate, or topic. If the renderer uses `white` internally, map it to `whitebox` in URLs. When switching or sharing, write the model actually visible. Preserve an explicit `mode=whitebox` after refresh.

| Visitor action | Expected result |
| --- | --- |
| Open `/sky-view` or `/sky-view?mode=whitebox` | An orthographic whitebox shows the whole campus with few labels. Buildings are selectable. Offer one-click views of the full campus, a north-up top view, and representative local places. |
| Open `/sky-view?mode=sandbox` | Show an interactive color overview with terrain, roads, and landmarks immediately. Offer layer controls for labels, plants, and existing walls. Provide terrain cutaways where useful to visitors. |
| Open a shared `/campus` link | On the old path, preserve how mode, place, gate, topic, block, layers, and camera are interpreted. Direct access, refresh, and Back should reach the same target. |
| Rotate, pan, and zoom before switching models | Preserve focus, heading, downward angle, view width, and selection. Calibrate the difference between map north and model north. Rotate the compass with the view and update the horizontal scale using current pixels per meter. Frame the visible area around cards and toolbars. |
| Select a building, tap a label, or search | Select the nearest roof or exterior wall hit. Exclude courtyard holes and recesses. Outline the selected building separately and show sources, estimated height, focus controls, and viewpoints. Support aliases, areas, categories, and clearing filters. Index key buildings, topics, and gates. Let visitors switch gates, then choose a viewpoint. |
| Copy a link, reopen it, or return to the walk | Save mode, place or gate, viewpoint, topic, layers, and manual camera settings in the link. Validate IDs, finite numbers, and camera limits on load. Returning restores the original save. Only an explicit **Start walking** action should place the player at the chosen viewpoint. The player must be able to stand, step forward, and see the target. Browsing and viewing images leave walking progress unchanged. |

Store the camera target `x,y,z`, yaw, downward angle, and view width. A preset might use `/sky-view?mode=sandbox&place=library&angle=2`. Store the standing position and sightline separately for ground views. Keep them clear of building centers, water, and traffic lanes. Check every directory entry's link, arrival point, and turning behavior. Let site evidence determine the number of views.

Use ground elevations from the exported scene for framing. The walk's collision surface and the export may differ in height. Extract base elevations by gate or landmark ID from the same modeling data. Validate them at build time and send only the required values to the browser. Check lintels, steps, ground, and eye height. Verify arrival points and sightlines in portrait and landscape separately.

For an existing service, record previously shared links and expected views before adding compatibility. In Mingde, `/campus?gate=south` opens the full-color south gate and `/campus?mode=white&gate=south` opens the whitebox south gate. The new `/sky-view?gate=south` opens the whitebox south gate. For a redirect, write the old mode explicitly in the new URL and keep other valid parameters. Replacing the path alone can change the model behind a bookmark. Compare selected controls, the actual canvas model, place, viewpoint, and reshared link.

### Frame a campus from its entrance

When a visitor wants to see how people enter, confirm the gate and the landmark beyond it. A main entrance sign alone cannot tell you which gate gets the most foot traffic. Place the camera high outside the gate. Aim along the path across the plaza to the landmark. Keep the crossing in the foreground, the far edge of campus in view and enough streets on both sides to locate the school. If a nearby tower hides the opening, move the camera sideways and check the sightline again. Keep a separate view for the full neighborhood. Only draw an enrollment boundary from a verified source.

Check the actual image in both models on a phone in each orientation, a tablet and a desktop. Follow the route from street to gate to landmark. Keep labels off the gate opening and test their hit areas. Open the gate from its label and from a direct link. Closing it should restore the expected overview. Verify that sharing, reloading and switching models preserve the framing and leave the walk save intact.

When the opening view includes nearby blocks, request their geometry with the selected model. Skip those requests on campus-only links. Test with prefetch disabled, slow streets and a failed request. The school should remain usable while the streets recover. Check the camera as well as layer readiness when changing between views that share the same streets. If the close view shows people walking, use anonymous figures, respect reduced motion and stop rendering when the action finishes.

## Put controls in the corners and keep the center clear

Keep familiar Siming actions in the same positions on desktop and phones. Show only actions available in the walk, whitebox, or sandbox. Use each site's own names, features, and assets. Keep shared controls in the same corner when switching models.

| Corner | Walk | Whitebox and full-color sandbox |
| --- | --- | --- |
| Top left for location | Round mini-map, place, direction or distance, exploration progress, and map credit. Tap the map to see the location. | Campus or selected place, current mode, and model switch. Keep the map credit. |
| Top right for tools | A row of round icons. Siming has feedback, sound, recenter, and pause. Include help, time of day, or photos if available. | Share the view, save an image, open help, and return to walking. Give icons readable names and expose toggle state. |
| Bottom left for movement | Short keyboard hints on desktop and a thumb joystick on mobile. Stop movement on release, loss of focus, a dialog opening, or screen rotation. | Hints for rotation, pan, and zoom, plus common views and the place index. On narrow screens, group them behind a named button. |
| Bottom right for actions | Group travel modes and nearby actions together. Use one row on desktop and several on phones. Update nearby targets and distances in meters as the player moves. | Group direction, layers, and zoom together. With a selection, allow viewpoint changes and entry to the walk. Closing details restores the full overview. |

Leave room in the center for landmarks, roads, and dragging. Let pointer events pass through transparent areas outside the panels. Handle map, joystick, toggles, and scene gestures separately. Show keys on desktop. Space touch targets away from system safe areas and browser toolbars. Let long names and large text wrap. Take separate screenshots of the bright whitebox, full-color sandbox, and dusk walk. Check text contrast and target visibility.

A finger may start on a label. Put the canvas and selectable labels in one gesture container and bind camera controls to it. Select only after a single-finger tap ends. Clear the candidate when a second finger lands, movement exceeds the tap threshold, or the gesture is canceled. Keep keyboard activation. Start one finger on a label and the other on the ground. Spreading them should narrow the view without opening details. Test clicks, drags, and Enter separately. After closing details, common drawings, reset, and entry to the walk should remain directly available.

In every view, try a real action in each corner. Check that each control's bounds fit in the visible viewport and its center hits the control or a child. Confirm a real change in the map, camera, layer, or arrival point. Simulate screen rotation and check that buttons and joystick actions do not also move the scene or camera. When the keyboard opens, size the directory using `visualViewport.height` and `offsetTop`. Check that a single search result stays above the keyboard and can be tapped.

Use left drag to rotate, right drag or Shift-drag to pan, and the wheel to zoom around the pointer. On touch, use one finger to rotate. With two fingers, pan by the midpoint and zoom by the distance between them. Prevent accidental taps after drags, pinches, and cancellations. Support arrow keys, zoom buttons, north-up, reset, search, and Esc. Leave shortcuts alone during text composition and in dialogs. Give the selected label priority. Hide labels that cover controls, overlap other labels, or fall outside the view.

## Make the current view interactive first

1. Resolve the route and camera before importing code and overview data for the selected model. Load the walk, standalone whitebox export, gallery, and other scenes on demand. For a large site, show an interactive overview at the right scale first. Add detail by visibility. When neighboring blocks are in scope, keep their road network and boundaries in the overview. Fetch nearby geometry and textures by viewport, zoom, or direct action.
2. On a model switch, keep the current view until the new model is ready. Share in-flight promises and decoded assets. Ignore late results for an old selection. Clear failed cache entries and offer retry. Prioritize explicit actions. Only after the first interactive frame, prefetch nearby areas at low priority with limited concurrency. Pause when hidden, offline, on a slow network, or using Data Saver. Follow the [build checks](service.md) for hashes, file limits, and chunk reconstruction.
3. Request a redraw only when camera, layers, assets, or window change. Limit pixels and shadow size by device. Measure labels in batches after layout changes. Update only projections during rotation. Test rest, hiding, and recovery with the [rendering checks](rendering.md).

### Check the mini-map after rotation

Open a three-view drawing, rotate the phone, close the gallery, return to portrait, recenter, and select a gate. Compare campus outline, streets, north, and the location dot at the same camera pose. The pointer can still move after the cached base map has disappeared.

If the base map comes from a separate canvas, keep the geometry needed to redraw it. Invalidate both the base map and the last camera cache when the canvas recovers, the window resizes, the gallery closes, or the tab becomes visible again. Rebuild the current layers on the next draw. Rebuild the district map only in district mode. In an isolated browser test, clear the base map cache. Compare the image, camera, and save before and after recovery. Verify drawing stops at rest.

### Reduce startup wait

Even with a small transfer, check the order of requests in the network panel. If the browser waits in turn for the entry script, renderer, model code, and geometry, try loading them in parallel.

- At build time, follow static imports from the overview and selected model to collect hashed scripts and styles. From the chunk manifest, get the files that model needs on the first frame. Remove files already loaded by the entry point. Include a dynamic import only if measurements show every first frame needs it.
- For shared HTML, select this group in the page head by path and mode. Use `modulepreload` for scripts and `preload as="style"` for styles. Match the URLs and cross-origin credentials of the real requests. For model files, [count transfers in WebKit](performance.md#check-model-downloads-in-webkit) before relying on `preload as="fetch"`. If a legacy link needs the place directory to determine the mode, load shared files first. Keep the original imports and loaders for browsers that ignore these hints.
- Declare UTF-8 and the mobile viewport before adding the loading script. Check that the full `<meta charset="utf-8">` is within the first 1024 bytes of the built HTML. If the local response supplies a charset and production sends only `text/html`, retest Chinese titles and loading messages with production headers.
- In a separate browser, delay the entry script. Open the whitebox and sandbox separately with prefetch off. Confirm the selected model starts downloading early and transfers only once after the script is released. Then disable interception and test repeat visits with normal caching. Alternate cold starts for both versions on the same machine. Record first byte, model request start, first usable input, and first zoom. Exclude network changes before the entry script from any claimed improvement. Remove hints that bring unrelated requests, duplicate transfers, or slower interaction.

## Test links and first interaction separately

Use Bun 1.4.2, Node.js 22+, Chrome, and `@playwright/test` installed by the target service. Check existing test criteria first. If the service has no test, copy the [example](../assets/campus-load.mjs) to `source-code/frontend-web-ux/tests/campus-load.mjs` there. Adapt `viewer`, `optional`, sample place IDs, and expected behavior of legacy links. The example assumes the page draws the first frame and binds input, removes `#boot`, sets `#world[data-model]` to the actual model (`white`, `whitebox`, or `sandbox`), then calls `performance.mark("campus-interactive")`. During rotation, `--north` on `#north` follows the camera. The example treats `.bin` as gallery data only. If the model also uses chunks, filter by actual filename.

From the service directory, run these commands against the local build already running. Substitute its loopback port. The first command directly opens and refreshes 12 example URLs on desktop. Check the actual model, selected button, place, topic, and second viewpoint. The second command runs four cold starts for two representative entry points. The third measures first zoom by desktop click and mobile tap using the same method as Siming. A 200 response, matching title, or correct URL alone cannot establish which model rendered.

```sh
node source-code/frontend-web-ux/tests/campus-load.mjs http://127.0.0.1:5334/ --routes
node source-code/frontend-web-ux/tests/campus-load.mjs http://127.0.0.1:5334/
node source-code/frontend-web-ux/tests/campus-load.mjs http://127.0.0.1:5334/ --zoom
```

Repeat cold-start measurements from the World root with the actual service name.

```sh
bun run build --service world-example
bun .agents/skills/create-new-world-service/scripts/bench.ts world-example campus 3
```

[bench.ts](../scripts/bench.ts) passes a loopback URL to the test. Each round opens `/sky-view` and `/sky-view?mode=sandbox` from a cold start. Use fresh Chrome processes in sequence for both models on desktop at 1440 × 900, DPR 1, and in touch emulation at 390 × 844, DPR 2. Disable caching. Set latency to 100 ms, downstream to 500000 B/s, and upstream to 125000 B/s. The test writes an array of four JSON records to standard output, sends diagnostics to standard error, and exits nonzero on a missed limit. Append the previous version's `dist/client` path for alternating comparisons. Keep every reading, the slowest value, and outliers. If the old release supports only `/campus`, test its original path separately with the same device, network, and action. Label both paths. The old version cannot serve as a baseline for an unsupported URL.

| Measurement | Pass criteria in the example |
| --- | --- |
| First interactive frame | From navigation to `ready` in under 2000 ms, with the correct model and a usable canvas. Check image content in a screenshot too. |
| Actual drag | From navigation to the first heading change (`entered`) in under 2400 ms. Press, move 92 times, and release. Verify a real change in direction. Collect at least 45 requestAnimationFrame (rAF) samples. Keep the 95th percentile (P95) below 40 ms and record `max`. rAF intervals measure callback timing only. |
| Transfers and errors | `initial` sums `transferSize` for same-origin navigation and resources completed before readiness. Keep it below 610000 B. At the end of the drag, `bytes` sums resource entries excluding the main document. Keep it below 1900000 B. No page errors, automatic save requests, or unrelated downloads. |

**For a direct comparison with Siming, measure first zoom separately with `--zoom`.** Use the same network and DPR 2 on both device types. Open `/sky-view?mode=sandbox` on a fresh page for the new service. Use the actual Siming sandbox URL, such as `/campus?mode=sandbox`, for comparison. Verify target quality, a visible overview, and the full-color selection. Check that `#plus` accepts input. Record the width of the horizontal scale `#scale`. Click or tap **+**, wait for the scale to change, then wait two more animation frames. This should take under 2000 ms from navigation. Sum `encodedBodySize` for requests completed by readiness. Report it separately from the transfer figures above. Check drag and zoom independently.

## Test repeat visits, recovery, and device input

- **Caching.** The benchmark above returns `no-store`. Also use a build server with normal cache headers. Stay in one fresh browser context and leave Playwright request interception off. For each model, visit, leave for a blank page, and return. Check hashed URLs, request start and end times, and the first-frame marker. On the first visit, required models should transfer a positive number of bytes and finish on time. On return, a same-origin cache hit has `transferSize = 0` and the same positive `decodedBodySize`. Verify that startup skips the other model, gallery, and walk. Nearby prefetch should start after the interactive marker.
- **On demand.** Test `prefetch=0` and Data Saver separately. Before input, expect no neighboring area requests. After selection, expect one. In a separate context, delay a model or drawing, switch back to the original mode, then allow the response. Check that the late result cannot switch views. Simulate a failure and retry. Keep the original view usable throughout.
- **Touch.** Drag one finger, double the distance between two fingers, pan without changing that distance, and tap actual buildings and labels. Check that the view width halves on zoom, the scale stays fixed during panning, and gestures do not select anything by accident. On narrow and landscape screens, check bounds and overlap of the directory, details, direction, layers, and zoom controls. Leave room for safe areas, the keyboard, and the selected building.
- **Safari.** Open the local build on a dedicated iOS simulator or real device. Switch from whitebox to sandbox, look down, face north, search an alias, change viewpoints, view drawings, rotate the screen, enter at a gate, and take a step. For moving gates, wait for opening and closing to finish and check their actual states. If a building is open to visitors, cross the threshold, stand under the roof, reopen the page, and leave the building. Test returning to the original save and resuming from the background. Verify that controls respond, the keyboard leaves results visible, and the scene matches the view. Record device, OS, screenshots, and failed steps. Report Chrome touch emulation and Safari separately.
