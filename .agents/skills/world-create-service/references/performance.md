# Reproduce the delay the player sees

If the player can already move but the CPU stays busy or the fan keeps running at rest, use the [rendering and wake-up checks](rendering.md). Separate empty callbacks, continuous drawing, and the cost of movement. The project's `$world-optimize-performance` skill explains how to adjust the main loop using the results.

## Measure from the repository root

Use Bun 1.4.2, Node.js 22+, an installed Chrome, and the service's own Playwright. Build on the workstation and wait for compression to finish. Keep the previous compressed build. Compare both versions one at a time on the same machine, route, network, and browser version. Avoid running builds or simulators at the same time.

Look for the tests in the table below under the selected service's `source-code/frontend-web-ux/tests/`. The example assumes a Siming version with all three local tests. If any are missing, run only the available modes. Other services can run their own `bun run test:e2e` and record the first movement and area change.

```sh
bun run build --service world-xmu
bun .agents/skills/world-create-service/scripts/bench.ts world-xmu all 3
```

In `all` mode, the [benchmark script](../scripts/bench.ts) serves precompressed files on a random loopback port and stops when done. It needs no login or live API. Replace `all` with `desktop`, `cold`, or `streaming` to run one suite. Streaming runs once per build. Use the same root command on Windows and macOS. For a new service, adapt tests, timing markers, resources, and controls in its own `source-code/frontend-web-ux/tests/`.

For a campus project, run `bun .agents/skills/world-create-service/scripts/bench.ts world-changsha-mingde campus 3` with the target service name. Run `campus` separately from `all`. Each round opens the whitebox at `/sky-view` and the full-color sandbox at `/sky-view?mode=sandbox` on fresh desktop and touch pages. Follow the [campus checks](campus.md) to adapt [campus-load.mjs](../assets/campus-load.mjs). Use `--routes` to check explicit `?mode=whitebox` and old `/campus` deep links. Use `--zoom` for the first zoom at DPR 2. Also check the four corners, repeat visits with normal caching, and real input in Safari. The vehicle metrics below apply only to routes with driving.

Test the first walk separately where available. Zhangzhou's `walk-load.mjs` presses W on desktop and moves the joystick in touch emulation. It checks actual movement, draws, and downloads. For both models, use the [overview rendering checks](rendering.md#test-the-campus-overview-separately) to verify rest and a second input. Adapt the tests for each new service. Each command below runs three rounds.

```sh
bun .agents/skills/world-create-service/scripts/bench.ts world-xmu-zhangzhou walk 3
bun .agents/skills/world-create-service/scripts/bench.ts world-xmu-zhangzhou campus 3
```

If the network waterfall shows textures blocking entry, make first-frame textures from the source assets. Keep detail in large areas such as the sky according to their screen coverage. Reduce repeated road, wall, and plant textures. Load terrain and buildings shared by both entry points in parallel. Once ready, improve nearby detail as the device and network allow. Compare sharpness on the first and upgraded frames at the same camera position. Direct entry to the whitebox or sandbox should skip textures used only for walking. Verify that the map still opens the chosen place with prefetch off.

To check a possible regression, append the previous build's static directory for the same service, such as `../previous/dist/client`. Use the same tests for both builds and alternate which runs first. Keep failures in the table. A failure in either build returns a nonzero status. Set `WORLD_BENCH_VERBOSE=1` for raw data. If both builds slow down, check local GPU use first. Use the waterfall and the longest frame to separate initial entry, area changes, and the first draw of a new model.

Use the thresholds from the selected service's tests. The driving limits below apply only to Siming (`world-xmu`). Its whitebox and sandbox retain their [campus budgets](campus.md). For historical comparisons, report the previous Siming driving limits separately for each round (610,000 initial bytes, 1,900,000 cumulative bytes and 12,000 ms for desktop materials, all strict upper bounds). Keep the original results.

| Existing test | What to check |
| --- | --- |
| `desktop-load.mjs` | Start a fresh Chrome process with cache off, 4 Mbps downstream, and 100 ms latency. At high desktop quality, enter the car and accelerate. Materials must be ready after entry and in under 13,000 ms from navigation start. |
| `cold-load.mjs` | Use mobile touch emulation on the same network. Press the accelerator and drive through the gate. Same-origin `transferSize` through `xmu-playable` must stay below 700,000 bytes. The cumulative total at the end of the 3.3 s drive, including that initial transfer, must stay below 2,100,000 bytes. Expect no automatic save requests. |
| Both devices | From navigation start, reach `xmu-playable` in under 2000 ms and enter the car in under 2400 ms. Keep the 95th percentile (P95) of driving frame intervals below 40 ms. Review each result and the slowest sample. Keep outliers. |
| `streaming.mjs` | Stall or interrupt campus downloads on purpose. Test cancellation, teleport and reopen, retry after failure, flight, tours, and rooftops separately. |

`swapFrameMs` is the longest interval across three animation frames starting when the full campus first appears ready. A dash means the test did not observe the switch. A single long frame can disappear in P95. Compare `swapFrameMs`, `maxMs`, and P95 to separate a one-time stall from sustained frame loss.

## Check model downloads in WebKit

Run a compressed build on loopback. At the local server record the requested asset paths for each visit. Derive the expected model parts from the build manifest for the selected route, saved location, camera and outfit. Test the whitebox, sandbox and both walking cameras separately with optional prefetch off.

1. Open a new WebKit context for each route. Wait for a usable scene and, where applicable, the chosen outfit. Compare the sorted list of model requests with the expected list, retaining duplicates. A browser can issue both a link preload and a fetch for the same file even when the URL and credentials match.
2. If that happens, start one fetch for each known opening model in the page head. Store its promise by canonical URL and hand it to the normal loader. Check status, timeout and decoded length. Remove failed entries so the loader can recover. Keep the existing request path for assets chosen later. Hold the entry script to verify that transfers start early, then release it and check the actual scene and first input.
3. For a separate cache test use a temporary disk profile, for example `webkit.launchPersistentContext("", { headless: true })`. Visit the route, go to a blank page, clear the server counters and return with the same profile. Leave caching enabled and avoid request interception. An immediate revisit to unchanged immutable assets should cause zero requests for those files. Close the profile after testing.
4. If the decoded model length equals the compressed file size, compare identity and gzip responses. Match local and production headers. Test `Content-Disposition: inline` for binary model assets and confirm both decoded sizes. A deliberately truncated part must still fail validation.

Record the results for the actual browsers used. Repeat touch input on iOS Simulator before claiming Safari coverage.

## Keep character code out of static views

Check the built import graph and the first network requests for the whitebox, sandbox and first-person walk. A shared scene module can pull in the animation mixer, skeleton and general glTF loader before any character is visible. Split by what the player can see. Keep camera controls, collisions and the selected landmark ready. Load the character modules immediately on a third-person start or when the player switches to that view. Load vehicle geometry when the vehicle appears.

For a small set of fixed Sculta assets, consider a separate static mesh reader only if the general loader is still a measured cost. Keep the original GLBs. Verify the export format at build time. For example, a scene of uniquely named, untransformed triangle meshes with a single binary buffer can use read-only views of positions, normals and indices. Validate the buffer ranges, component types, strides and counts. Clone shared attributes before editing vertices. Use the standard loader for hierarchies, materials, skinning, morphs, animations and unsupported formats.

- Parse each allowed file with both readers. Compare every name, position, normal, triangle index and bounding box. Exercise malformed data and a skinned character to confirm that the restricted reader rejects them.
- With prefetch off, compare first input and completed encoded bytes in [paired walks](../assets/walk-compare.mjs). Include the same saved place and outfit, switch cameras and ride. Check the first movement in third person too.
- Compare matched views on desktop and touch. Repeat visits with disk caching. Check that the build still reconstructs the source assets. Undo the split for any model that differs or loses support after an exporter change.

## Start walking before full detail arrives

Compare the same landing in first and third person. Include a saved indoor position and a street entrance. If a visible character holds up the first step, try the following sequence.

1. Keep the source model. Derive a lighter skinned mesh offline. Keep joint names and order, inverse bind matrices, weights, materials and clips compatible. Compare the silhouette, hands, seams, feet and handlebars from the actual camera. Verify each outfit separately.
2. Build preload hints from the final hashed files. Respect the explicit view, then the saved camera and outfit. Request just the selected light mesh alongside the arrival scene. Skip outfits in first person, maps and drawings. If saved state is ambiguous, let the game choose the assets.
3. Let the player move with the light mesh. After the first interactive frame, load higher detail for the visible outfit at low priority. Start with at most two chunks at a time. Yield to explicit actions and pause on hidden tabs, offline, slow connections or Data Saver. Reuse completed parts. Keep speculative nearby downloads separate and test with them disabled.
4. Check mesh identity and skeleton compatibility before replacement. Swap geometry on the live rig, leave the animation mixer and camera running, dispose of superseded resources and redraw once at rest. Keep the working model on failure. A late response must never replace a newer selection.
5. Hold detail responses while running and mounting a bike. Release them and compare position, heading, camera, selected outfit, animation and pedal contact. Interrupt an upgrade by changing location or view. Check cancellation, deliberate retry, saved selection and a warm return. Keep request interception out of timing runs because it disables the normal browser cache.

Use the [paired walk example](../assets/walk-compare.mjs) with two compressed builds on different loopback ports. From the service directory with Playwright installed, run the following command. The first URL is the baseline. Adapt the settings at the top of the example for your project. It uses a mobile viewport with keyboard input. Test touch separately.

```sh
node ../../.agents/skills/world-create-service/assets/walk-compare.mjs http://127.0.0.1:5379 http://127.0.0.1:5378
```

Each pair uses the same URL parameters and network conditions. Reverse the order on the next round. Keep all samples, including failures. Compare navigation to the first actual displacement, completed encoded asset bytes at interactivity and repeat transfer bytes. Reopen the original explicit URL on the repeat visit. Some games remove a temporary camera override from the address bar. Validate a plain reload and saved-camera restoration in separate tests.

## Find where time goes on a slow public site

Only when the user asks to test a deployed service, run `bun .agents/skills/world-create-service/scripts/bench.ts world-xmu live 3`. Only `live` contacts a site in the production inventory. Use it only if the service has `live-load.mjs`. The script tests entering the car with keyboard and touch in 1–5 pairs of fresh Chrome processes on the default network. It disables caching and analytics and checks the commit before and after. A timeout for playability or vehicle entry, a page error, or an unexpected save or analytics request fails the run. Repeat if the version changes.

In the results, `connect` includes `tls`. Measure `ttfb` from the request start. The `assets` interval starts when HTML finishes downloading and ends at the last completed same-site resource before playability. The remaining time until playability is `afterAssets`. Values are in milliseconds. Download and execution may overlap. Check the waterfall separately for requests still in flight. Verify the connection before blaming model size.

Test direct links, restoring a save, and opening the overview separately. On Mac, use Safari on a dedicated iOS simulator to check rotation, touch, movement, textures after a long load, and recovery. State whether the browser was simulated. Results apply to the tested network conditions.

If the map opens slowly, measure the first open, a reopen on the same page, and another after refresh. Record time from click to a usable directory, chunk count, bytes transferred, and cache hits. Repeat with prefetch off. If loading continues past timeout, keep the failure. In a separate diagnostic run, wait longer to see whether all assets arrive. In one Zhangzhou Safari simulator test, the directory appeared after about 16 seconds, beyond the original 15-second wait. Extending a timeout helps observation only. Test return visits under normal caching. The local cold-start server in `bench.ts` sends `no-store`.

## Choose files based on the slowest stage

Paths below start at `source-code/`. Here `home/` means `frontend-web-ux/src/pages/home/`.

- **Slow connection or large downloads.** Separate connection, first byte, and download in Navigation Timing. Check finished and unfinished requests by start time and `transferSize`. Verify the returned `Content-Encoding`, cache behavior, and asset version. A model size change cannot explain unchanged TLS or server queue times.
- **Downloads finish before the game responds.** Trace decoding, geometry creation, compilation, and first-frame upload on the main thread. Follow `development-automation/{split-campus,starting-ground}.ts` to split out the real entrance, player, initial ground, and collision data together. In `home/{main,stream-campus,daylight}.ts`, wait for the first frame and usable input before loading distant areas, sharp textures, landmarks, the guide, and the on-demand map. Prepare saved or linked destinations ahead of time. Have collisions ready before crossing a boundary. Verify byte-for-byte reconstruction and version the binaries. Keep timing markers honest. A blank canvas or hidden controls cannot count as playable.
- **A stall when switching to the full scene.** Record frames around the switch. If `getProgramInfoLog` calls cluster at the first draw, see `home/district-shaders.ts`. Filter by visibility, deduplicate materials, and precompile with the final lights and render target. Keep the entrance playable. Swap the full scene and collisions together. Recheck `district-shaders.test.ts`, the longest transition frame, and time to scene readiness.
- **Stutter while driving or switching to the overview.** Fix the camera, focal length, and actual drawing dimensions. For multiple passes, temporarily set Three.js `renderer.info.autoReset` to `false`. Reset it manually at the start of each frame. Read `render.calls` and `triangles` after composition. Restore the setting afterward. In a separate local comparison, turn shadows off to isolate their cost. Test still frames and high-speed driving separately. Measure frame rate independently of triangle count.
- **Few draw calls with many triangles.** For visible geometry, multiply faces by instances and group by type and distance. See `home/distance-detail.ts` for simplifying window frames, rails, and grass based on nearest bounds, resolution, and focal length. Use different switch distances when moving closer and farther to prevent flicker. Keep original collisions and roof indices. Follow `home/actors.ts` to preserve poses and colors of distant crowds while skipping repeated shadow passes for small objects. In `home/desktop.ts`, update near shadows in real time and stagger distant shadows across frames. Refresh on turns, teleports, lighting changes, and scene changes. Compare close, telephoto, and overview shots, driving P95, and `distance-detail.test.ts`.
- **Movement and the follow camera occupy the main thread.** If CPU samples point to `Game.collides`, see `home/obstacle-grid.ts`. Filter static objects by area first. Keep the original height, outline, and water checks. Handle whole-area replacement, added platforms, and moving vehicles separately. Compare results and timings with a full scan using the same coordinates and radius. Run `obstacle-grid.test.ts`.
- **Phones overheat or freeze.** Use `frontend-web-ux/src/shared/quality.ts` to distinguish phones, iPads reporting a desktop user agent, and touchscreen computers. Adjust pixel count, shadows, and materials. See `home/aerial-forest.ts` for low-cost tree crowns. If iOS stalls on textures, time `texSubImage2D` separately. Compare direct canvas uploads with pixel arrays and check WebGL context loss and recovery. Keep ground, collisions, and access the same on both quality settings.
- **Many requests or a busy VM.** Align request initiators, access logs, and CPU sampling windows. Nginx serves static pages and Bun handles only APIs. In `home/persistence.ts` use versioned keys per service, local validation, change detection, and conflict protection across tabs. Normal startup, movement, and exit must never call `/api/save` automatically. Import older saves at the player's choice. Warn on validation or quota errors and protect previous values. Run `persistence.e2e.ts` to test reopening, offline use, and conflicts. Keep saves out of analytics.
