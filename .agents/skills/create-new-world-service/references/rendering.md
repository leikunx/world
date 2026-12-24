# Does the scene keep drawing after the player stops?

When the fan keeps running, stop at a camera position you can reach again. Measure entry, continuous forward movement, settling after key release, leaving the map open, viewing help, and resuming input separately. For startup, network, or server costs, use the [loading checks](performance.md). The steps below use a local preview only.

## Repeat one route

From the repository root, use Node.js 22+, Chrome, and `@playwright/test` installed in the selected service. Read its `package.json` and test configuration first. Use dedicated ports, a temporary data directory, and a fresh browser context. Keep build mode, camera, viewport, DPR, input, and prefetch settings the same. Avoid concurrent builds and simulator startup. Alternate the two versions, run them one at a time, and keep outliers.

The Zhangzhou example assumes the walking page is running locally on port 5300. Check that `/api/health` reports `world-xmu-zhangzhou`. If there is no preview, follow the service guide. Point `WORLD_XMU_DATA_DIRECTORY` and `WORLD_XMU_ZHANGZHOU_DATA_DIRECTORY` to different temporary directories. Start `bun run --cwd services/world-xmu-zhangzhou dev`.

```sh
node .agents/skills/create-new-world-service/scripts/measure-render.mjs world-xmu-zhangzhou http://127.0.0.1:5300/
```

The [measurement script](../scripts/measure-render.mjs) enables Zhangzhou's `inspect` and `prefetch=0`. It starts a fresh Chrome process, walks twice, checks that the pose changes, and opens the map and help in turn. Save the baseline. On a version that should sleep at rest, add `--expect-idle` to the same command. It checks for zero additional draws at rest. In Zhangzhou it also checks that the drawing buffer returns to its still size after key release. Read the exit code before the JSON. The script prints completed samples even if an assertion fails during a run.

For another service, supply its name, loopback HTTP address, a unique canvas selector, a visible ready marker, and the movement key. For Suzhou, use `--canvas '#city' --ready '#city[data-ready="true"]' --key w`. Generic mode measures draws at rest, during motion, after release, and after a second input. In a continuously animated scene, drawing alone cannot prove the key worked. Use the service's route tests for player movement, touch, and the map. If the player must enter a car, click to begin, or log in first, add those actions to the service test.

The script targets main-thread WebGL2. It intercepts browser requests and allows only local same-origin GET, HEAD, and development WebSocket connections. It disables service workers. Test caching on a separate page. For workers, WebGPU, multiple canvases, or extension draws, count the calls used by that backend. If you see no first frame or no real movement frame, check where you measure first.

## Test the campus overview separately

Open the default whitebox and the full-color sandbox on the same service version in turn. Each command starts its own Chrome process. Replace 5300 with the local build preview port. If the development server uses hot reload, check the precompressed build too.

```sh
node .agents/skills/create-new-world-service/scripts/measure-render.mjs world-xmu-zhangzhou 'http://127.0.0.1:5300/sky-view' --expect-idle
node .agents/skills/create-new-world-service/scripts/measure-render.mjs world-xmu-zhangzhou 'http://127.0.0.1:5300/sky-view?mode=sandbox' --expect-idle
```

The script verifies the actual model, drags an uncovered area of the canvas, and checks the compass, drawn frames, and final buffer size. A second drag should change the direction and drawing should stop again. The `afterResume` sample starts after the second drag settles. Test background recovery separately. When adapting the script, check the canvas `data-model`, compass `#north`, angle variable `--north`, and default gesture. See [campus checks](campus.md) for the first rotation, panning, model switching, and manual camera changes.

At 1512 × 982 and DPR 2, both Zhangzhou models ran at about 30 fps during a drag. The 95th percentile (P95) of actual draw intervals was 33.4 ms. After settling, the buffer went from 1512 × 982 to 2306 × 1498. No new frame callbacks or draws occurred in the initial idle sample or after either drag settled. Use local readings for your device. These sizes are specific to that test.

Siming's separate viewer waits for `#viewer[data-stage="ready"]` so scene detail has loaded. It reads the actual rotation of the SVG inside the compass. The script also supports the CSS variable `--north`. Replace 5298 with your local preview port and check both models.

```sh
node .agents/skills/create-new-world-service/scripts/measure-render.mjs world-xmu 'http://127.0.0.1:5298/sky-view' --expect-idle
node .agents/skills/create-new-world-service/scripts/measure-render.mjs world-xmu 'http://127.0.0.1:5298/sky-view?mode=sandbox' --expect-idle
```

For a cold start, time the first useful interaction. For power use during normal dragging, wait until models, terrain, and shadows settle. For a return visit, check response headers first. A development preview may set `no-cache` on every asset, leading to conditional requests for unchanged files. Repeat with production cache rules. Check bytes transferred and reuse by filename. Report 304 responses separately from full cache hits.

### Repeat after switching views

On a narrow phone screen, tap zoom once and record the camera pose. Turn prefetch off. Alternate between whitebox and sandbox ten times. Wait for each model to load. Check the URL, selected button, and actual canvas. The pose should stay the same throughout.

The first two switches load both sets of resources. Keep the same tab, pose, and layers for the next eight. Watch for repeated requests for the same assets. On switches 2, 6, and 10, when back at the whitebox, read the event listener count in the Chrome DevTools Performance monitor. Another option is to call `Memory.getDOMCounters` from a CDP session on a dedicated test page and record `jsEventListeners`. If the count keeps growing, look for new listeners and frame loops created on each switch. Stable counts only cover that metric. Check texture and geometry disposal separately.

Once the view settles, sample another 2.5 seconds. Check the increase in draws and frame callbacks in the static view. Tapping zoom again should update the image immediately and preserve the walking save. If a switch needs a new area, check each requested URL and why it was needed.

## Read the measurements

| Observation | Next check |
| --- | --- |
| `calls` keeps rising and `fps` is near the display refresh rate | Find who keeps requesting another frame. Check the main loop, camera easing, shadows, reflections, and decorative animation separately. |
| `calls` is zero but `rafCallbacks` keeps rising | Look for empty loops, timers, pathfinding, and UI updates. A clock can keep running without redrawing the scene. |
| Few calls and callbacks but high CPU | Trace the main thread and workers. Check polling, input, audio, decoding, and other processes. |
| High cost only during movement | Compare `buffer`, `p95Ms` frame intervals, and motion quality. Test presentation rate and pixel budget one at a time. |
| Blurred image after release or a missed first input | Check whether the final frame restores the still size and whether input and completed asset loads wake the scene. |

- One animation frame can have several callbacks and hundreds of draws. The script counts distinct requestAnimationFrame (rAF) timestamps at which one of four common WebGL2 draw methods ran. It uses these for `frames` and `fps`. The `calls` count includes `outsideRAF`. Check this value separately to catch draws triggered by events. Frame intervals show `null` if there are too few samples.
- For `cpuPctOfCore`, sum the increases in CPU seconds for all processes in the dedicated Chrome instance. Divide by measured wall time in seconds and multiply by 100. A value of 100% means one logical core. If the process set changes or a counter goes backward, the value is `null`. Repeat the test. The sum includes CPU time of the GPU process. Measure GPU time, fan speed, system power, and cloud host CPU separately.

## Switching characters

With clean saves and caches, open the whitebox, sandbox, first-person view, and third-person view directly. Turn off prefetch and check the resource timeline. The first three routes should skip character downloads. In third person, enable movement first. Load the skeleton and actions for the selected outfit and wake once when ready. For an outfit change, a switch back, and a refresh, check requests for unselected outfits, cache reuse, and restored preferences. If an old page requests superseded chunks, test a fresh page and review the release policy for keeping older assets.

Switch back and forth at the same location. Record foot position, camera position, animation, and draw count. Move the camera closer near a wall and restore the distance in open space. Walk forward, release, ride, hover, open the map, take a photo, and return. Check movement and obstructions. Once interpolation ends and no other content moves, let the camera and animation sleep together. Ensure a completed outfit change, a view switch, and a return from the background each wake the scene. A looping idle animation will keep it drawing.

## Stutters while moving

Start moving on a cold page with default network settings. Repeat the same route with prefetch off. Continue the first run until the sharp textures and nearby models are ready. Record frame submission times, P95, the longest interval, and the last input. A single stall can leave P95 unchanged. Identify candidate assets by name and request completion time. On a temporary test page, measure WebGL `texSubImage2D`, `texImage2D`, and `generateMipmap` calls. Record source image dimensions and when each image first appears in a frame. Timing includes driver waits. Measure GPU time separately. Restore the original APIs afterward.

- Start with light textures that make the walking route easy to recognize and preserve transparent edges. Upgrade after the first usable frame as network conditions allow. Check the first frame under Data Saver, on a slow network, and with prefetch off. Disabling prefetch should affect only optional upgrades.
- If a full high-resolution panorama stalls movement during upload, decode and flip it in the background. Replace it when the view settles or the player takes a photo. Keep the working old texture until ready. Prevent an old scene or a late low-resolution asset from replacing a sharper one. Check the WebKit fallback, leaf edges, horizon, and color. Release only unused textures and bitmaps. Refresh shadows if an upgrade changes outlines or alpha cutouts.
- At both 30 fps and 60 fps, keep the last still frame. Record whether the high-resolution upload happens in motion or at rest. Check final clarity and additional idle draws after the upgrade. Undo the relevant delay or decoding option if a loop continues at rest, photos blur, or shading looks wrong.

Test nearby models in a separate round. Start with no building selected. Count requests and decodes while selecting a building, switching quickly to another, toggling the whitebox, entering the walk, switching views, and returning to the first building. When loading by wing and camera distance, confirm the player is still looking at that building before applying a late response. Check that original instances hide and return on exit. Limit resident meshes and compressed chunk cache size separately. Decoding again after eviction is expected. Check for duplicate downloads and increasing draw cost.

## Zhangzhou example and acceptance checks

These short samples used one Mac, Chrome 159, a 1512 × 982 viewport, and DPR 2. Set targets for the project's own gameplay and devices.

| Action | Original local build | Optimized local build | Verified release |
| --- | ---: | ---: | ---: |
| Frames drawn during 4.5 seconds at rest | 270 | 0 | 0 |
| CPU as a share of one core at rest | 30.4% | 0.4% | 0.5% |
| CPU as a share of one core while walking | 36.7% | 23.0% | 24.5% |
| Frames drawn per second while walking | 59.9 | 30 | 30 |
| Frames drawn in 3.2 seconds after settling on key release | 193 | 0 | 0 |

Zhangzhou separates physics from drawing. Request the next frame only for input, scene changes, or unfinished movement. Reduce the drawing buffer within the motion budget, then draw one sharp frame at rest. Test timekeeping, saves, and background recovery separately. If available, use the main loop and recovery checklist in `$knowledge-world-performance`.

When the latest Zhangzhou build is ready, run this regression test from the repository root. It starts its own local test service and isolates saves. Rebuild the service first if its source changed.

```sh
bun run --cwd services/world-xmu-zhangzhou test:e2e power.e2e.ts
```

Confirm that movement updates the view. Repeated draws should stop at rest, after map zoom settles, and on the help page. Check that settings survive reopening and the clock keeps running. Simulated hiding in the test checks event handling. Also test a real background transition or browser history navigation. Record `isTrusted` on `visibilitychange` and the value of `document.visibilityState`. Check `pagehide`, `pageshow.persisted`, and `freeze` and `resume` when available. If a second headless tab leaves the first `visible`, record only a loss of focus. Compare draw counts and position before and after freezing. Press a key or drag again after returning.
