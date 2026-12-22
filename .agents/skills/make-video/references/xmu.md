# XMU field notes

Use these measurements to choose an experiment. They describe one commissioned tour with a later request for a faster finish. Re-measure on the next scene and machine.

## Find the right artifact

From the World root, use `X=services/world-xmu`. Check which files are actually present before promising reuse.

| Local path relative to X | Use |
| --- | --- |
| `models/xmu-sandbox.blend`, `models/sandbox.json`, `models/SANDBOX.md` | Editable starting campus, source identity, inspection cameras, coordinates and limitations. The camera bookmarks need a flight path for a movie. |
| `real-world/README.md`, `data/survey/`, `data/osm/README.md` | Ground references, measured placements and attribution. Confirm photo and font permissions separately. |
| `not-code/runtime/world-xmu-cycles-fpv/` | Optional private film package. `XMU-FPV.blend` has the edited geometry, lighting, animated actors and 15 cameras. `Watch.html` is the offline viewer. |
| `not-code/runtime/xmu-siming-details/` | Optional later study. `XMU-FPV-Siming.blend` adds an editable Siming façade collection. `Pilot/` contains isolated test frames. `Siming-before-after.mp4` compares game screenshots. |
| `Production/` inside that package | `README.md`, `project.json`, `Shots.csv`, `route.json`, `FrameMap.csv`, `Verification.json`, `Soundtrack.wav`, `finish/`, `master-tools/` and `HD/`. Start here for exact reconstruction or edits. |
| `not-code/runtime/` | Optional local indexes include `world-xmu-cycles-fpv-paths.txt` for the delivery, `XMU-FPV-source-paths.txt` for inputs, `XMU-FPV-MP4-paths.txt` for exports and trials, `XMU-FPV-all-paths.txt` for production, and `XMU-video-index.csv` for metadata. Recheck paths and hashes after any move. |

Use `XMU-FPV-1080p.mp4` for the titled film, `XMU-FPV-720p.mp4` for the smaller copy and `XMU-FPV-Clean-1080p.mp4` for a silent edit without overlays. A cut from the clean MP4 is one more lossy generation. Reuse matching graded lossless plates where available. Never put movie audio, cache data or delivery files into a browser build.

```sh
# From the World root, with the private delivery mounted
A="$PWD/.agents/skills/make-video/scripts"
D="$PWD/services/world-xmu/not-code/runtime/world-xmu-cycles-fpv"
(cd "$D" && shasum -a 256 -c SHA256SUMS.txt)
python3 "$A/check_timeline.py" "$D/Production/route.json" "$D/Production/FrameMap.csv"
```

**Match the scene before resuming.** The original film and the Siming study share a scene title, frame count and camera markers. Compare the project SHA-256 with the batch settings or production manifest. The original rebuild scripts open `XMU-FPV.blend`. To film the added architecture, use [a fresh batch](batch.md) with the Siming file and review frames 436, 700, 1052 and 1260. A successful `status` can describe an incomplete pilot. Check verified frames, gaps and conflicts for the requested interval before encoding.

For the original recipe, copy the **whole package** to a new work directory. Read its `Production/README.md` and review scripts. From the copy's `Production/`, use a local Python 3.13 environment with that folder's requirements. Run `python rebuild.py check` before anything expensive. `python HD/rebuild_hd.py sample` is a bounded test on a compatible Mac with Metal and a C++17 toolchain. It renders four views and reconstructs two test images at 1264 and 2742. Its full `build` mode can render the first 1,261 UHD frames again and asks for 110 GiB for a fresh run. Do not launch it just to change sound, titles or file size.

If a matching existing render batch is available, inspect its `run.json`, per-frame records, camera IDs and signatures with its own tools before reuse. Check the scene and route hashes and recover only gaps. Do not pass those legacy folders to the new batch helper. For a soundtrack change, [copy the picture track](finish.md#change-only-the-soundtrack).

## Start with a clean checkout

[Build a new working copy](flight.md) from the sandbox and bundled camera controls. The original 43 markers select still viewpoints. The 15 flight cameras use the same east/north/up origin, 118.100° E and 24.437° N. The new rig retains the sandbox's meshes and lights. It recreates the camera moves only. Audit the gate, both portals, bridge and coast against the current geometry.

Use these take IDs with `--shots`. They run in the order supplied.

| Region | Take IDs in film order | Original frames at 30 fps |
| --- | --- | --- |
| Danan gate, library, Qunxian, field and Jiannan | `gate book court hall` | 1–780 |
| Furong Lake and buildings, Siyuan Reservoir | `water furong valley` | 781–1620 |
| West and east portals, Haiyun, College of Arts | `art exit east college` | 1621–2190 |
| Footbridge, beach, bay and closing panorama | `bridge sand bay sky` | 2191–2880 |

For a film-quality pass, work on the horizon, ground and moving foreground first. The film paired a warm sun at 1.3° angular diameter with a cooler sky, used AgX Medium High Contrast and −0.185 exposure, then graded in post. It used a 0.396-frame shutter for the original native section, stable scatter seeds, three bounces and adaptive sampling up to 24 with denoising. Adjust to the actual light and noise. Compare identical frames in both scenes. A colored world alone will not supply the distant ridge, layered trees, moving figures, traffic or water reflections. See [Astra's first-pass checks](first-pass.md) for a targeted review.

## Where the time went

- One 96-second, 30 fps film has 2,880 output frames. On the M4 Pro with Blender 4.5.18 LTS, the route-weighted 22-view 3840×2160 test at up to 24 samples measured 22.2 seconds/frame, or **17.76 hours** before finishing. A 2560×1440 test at 42 samples estimated 11.14 hours. Samples also changed, so the difference cannot be attributed to resolution alone.
- With an open brief, test the actual delivery size first. A 960×540 six-sample scout helped identify framing and haze quickly. Real-size consecutive tests caught window slats, lettering, thin rail, moving subjects and shimmer. Use representative **final** frames as reusable pilots after scene lock. Check the camera sweep, road joins, flower beds, sightlines, traffic and roof clearances before committing those hours.
- The faster edit retained frames 1–1261 from the verified 4K sequence. Of the remaining 1,619 output positions, 446 had fresh 1536×864 Cycles images plus depth, and 1,173 were reconstructed. That avoided directly rendering roughly 72% of the remaining positions. It does **not** imply a 72% total cost reduction. The final delivery was 1080p. Disclose mixed sources and possible edge artifacts. Never call this native 4K or apply it to a no-interpolation request.
- Keep the map, set dressing, lighting, camera revision, frame production, temporal grade, title plates, score and encode as separate stages. The scene retained all 8,030 original mesh object names and added 392. Object counts alone do not prove unchanged vertices. Check source digests and compare evaluated placements when that matters.

## Reconstruct only when the brief permits it

1. Use one clock. Here Blender starts at frame 1, time zero. The markers bind 15 cameras, each with two extra keyframes at each end for shutter sampling. Shot frames do not overlap. The tunnel skips its middle at 1800 → 1801. Never carry camera interpolation, motion blur, optical flow, depth or temporal filters through that cut. The last eight seconds decelerate into the coastal view.
2. In the faster segment, six samples and two bounces supplied RGB16 and floating-point depth. Verify whether Z is axial or radial against real camera pairs. Reproject from bracketing views using the evaluated projection and pose for the output time. Account for moving actors, wheels and wings separately. Retain visibility tests, handle disocclusion, and protect new foreground edges. A simple dissolve or image warp cannot reconstruct the scene. When depth and motion are unavailable, render the missing frames directly.
3. Add direct views at every cut, close approach, rapid turn, vehicle crossing or occlusion. The east portal, vehicle shadows, egrets and railing needed 40 + 27 additional renders, included in the 446. A long interval in the closing panorama produced negative depths at eight pixels. Bound blending weights to [0, 1], reject non-finite or nonpositive surface depths and reprocess the affected shot. Inspect reflections and thin edges at speed and in stills. Do not fill failures by holding a frame.
4. Maintain `route.json` with `fps` and ordered `shots` containing `id`, `start`, `end` inclusive. Maintain CSV columns `Output frame,Take,Source,First view,Second view,Input dimensions`. A direct `Blender Cycles` row points to itself with a blank second view. A `Reprojection` row brackets the frame with two direct views of the same take and dimensions, e.g. `1263,furong,Reprojection,1262,1266,1536x864`. [check_timeline.py](../scripts/check_timeline.py) checks hard cuts and reports source counts. Add `--native-only` to reject reconstruction. Compare sizes to the brief separately. The map records intent. Verify the real files and receipts too.

## Optional return to the game

Only when requested, adapt reusable geometry from the **edited scene**. MP4 encoding never edits models. The prior game update used the raised library and Jiannan lettering and two types of Haiyun end walls. It adapted the forecourt to the playable terrain, including 12 inferred lower steps alongside 13 upper steps. The three packed model payloads totaled 57,223 bytes for that release.

For an equivalent task inspect `not-code/film-landmarks.md` and `source-code/blender/film_details.py` in the target revision if present. Export into a fresh temporary folder, compare geometry, transforms and scale, and retain the canonical source. Use metres and check the conversion from Blender east/north/up to the game's actual axes. Test collision, lighting, real movement, save/restore, first-frame requests, cache reuse and graceful fallback. Follow the current repository's asset limits and release process. A movie task alone does not authorize modifying or deploying the game.
