# Check realism along a continuous route

## Start where errors are most likely

Turn [City Sandbox Astra's first test shots](city-sandbox-astra/references/first-pass.md) into a route a player can repeat. Mark the requested area, dates of the sources, and viewpoints a player can reach. In a new area, pick the three places most likely to look wrong. Record viewing distance, reference features, and what a pass looks like. For a local repair, check the affected places and nearby routes.

For example, walk from Baicheng Gate to Haibin. Pass through the gate at walking height and check clearance. From the coast, check that a retaining wall separates the upper and lower roads. Turn around to see whether nearby buildings meet the slope. Test the landmark, ordinary buildings, and road in the same whitebox section. If everything is offset, check the coordinate transform before moving any buildings.

## Check sources and elevations before building the whitebox

1. Read the service's `not-code/` and `data/survey/`. Follow the [geodata guide](city-sandbox-astra/references/geodata.md). Use a stable `source_id` to link each map outline, ground elevation, relative building height, and facade photo. Record the source, survey and photo dates, direction, permission, and credit for each. Separate measurements, estimates, and unknowns. Keep conflicting values and explain the choice. Store originals separately. Check redistribution rights even for publicly visible data.
2. Use one coordinate system, local origin, meter scale, axis convention, and vertical datum. Check at least two widely separated control points. Verify scale with a known distance left out of the fit. Record horizontal and elevation errors. A 30 m digital elevation model (DEM) may include tree crowns and roofs. Verify steps and entrance heights with photos or measurements. Optional Siming examples in `services/world-xmu/not-code/` include `scenic-references.md`, `grades-evidence.md`, `terrain.md`, and `haibin-route.md`.
3. Take a profile along the road, then cross sections through curbs, slope bases, platforms, and building foundations. At a lake, follow the water, bank, path, shoulder, and traffic lane in order. Between a gate and a beach, find where the upper and lower roads diverge in height. Fix the entrance platforms, blend slopes in sections, and check how the full foundation perimeter meets the ground triangles. Keep underpasses, open ground floors, and doorways clear. Include lights, trees, and rails in clearance checks.
4. Before extrusion, verify use and clearance for stands, canopies, bridges, stations, and waterfront structures. Resolve duplicate footprints across boundaries, detached wings, courtyard holes, and overlap between a building and its parts. Add the relative top height to ground elevation to get roof elevation. Record clearance beneath raised floors separately to avoid adding height twice.

If you have building GeoJSON, normalize fields in a working copy. Use that same copy with the bundled [context_audit.py](city-sandbox-astra/scripts/context_audit.py) and [prepare_blocks.py](city-sandbox-astra/scripts/prepare_blocks.py).

- Keep the top-level `id` and `properties.source_id` equal or supply only one. The scripts choose IDs in different orders.
- The audit reads `height_m` and `levels`. Extrusion uses `height` and `building:levels`. Confirm that the two source fields mean height above ground and total floor count before mapping them. Otherwise the whitebox may use `fallback_m` even when the audit shows a height. Compare heights and sources by ID in both outputs. Check unusual uses and floor heights against photos.
- Use `--local-m` only for local east and north coordinates in meters. Use `flat_test` for missing ground data only in trials. See the [geodata guide](city-sandbox-astra/references/geodata.md) for commands and dependencies.

## Keep one coordinate system from whitebox to street view

Keep both the whitebox and close view accessible. First make a rotatable orthographic overview with footprints in meters, relative heights, and stepped terrain. Include at least two landmarks for alignment. Label estimates. If a quick preview is requested, open the page, check outlines, labels, and zoom, and give the user a working link before adding detail. Continue unless asked to wait for confirmation.

Project the same point from the map into the scene and the overview, then back again. Check scale with an independent distance. Report coordinate conversion error separately from the map's own location accuracy. At gates, courtyards, bridge steps, and under eaves, compare visible geometry with the area a player can cross. Repeat the original route after rebuilding or replacing a model.

For three facade views, specify whether the set is front, side, and rear or front, side, and top. Keep baselines, structural bays, and orientation consistent with sources. Use verifiable material by default. When the user requests generated references, keep the original, model, prompt, date, and details used. List differences from photos. Use imagined facades only for design ideas. Measurements require independent evidence. Load galleries on demand and keep large originals out of startup.

## Use the bundled tools for web checks

Read the scripts in `references/city-sandbox-astra/scripts/` and choose by input. Only Python geodata processing needs Shapely 2.1+ and GEOS 3.10+. Blender scripts use Blender's Python. For an existing Sculta asset, check the source, GLB, and browser directly. For a new building, use [$world-create-blender-model](../../world-create-blender-model/SKILL.md).

| Astra tool | Web check |
| --- | --- |
| `context_audit.py`, `prepare_blocks.py`, `build_blocks.py` | Track unusual uses and bottom and top heights by ID. Keep inner rings. Export with the same ground origin and check openings, steps, spacing, and orientation. |
| `scene_audit.py` | Reopen in a clean process. Match source parts, exported nodes, and web instances one by one. Check for missing parts, texture references, overlapping placeholders, and unseen rear faces. |
| `shot_budget.py` | Sample positions along the route. For each landmark and ordinary building, record its closest distance, largest size in pixels, and obstructions. Detail the parts that fill the screen first. |
| `motion_audit.py` | Compare position, joint or local motion, support, and travel at adjacent times. In scenes without moving people or cars, use the player route to test bridge approaches, doorways, turns, and landings. |
| `frame_audit.py` | Fix viewport, asset version, camera, light, and seed. Check for missing screenshots, continuity, cold starts, and repeat visits. For a film, check the original frame sequence too. |

## Expand from one street to the playable area

- Follow the [landmark and neighborhood guide](city-sandbox-astra/references/modeling.md). Check each landmark's outline, openings, and main axis. Use building purpose, frontage, and direction to plan nearby bays, entrances, and roofs. Check side walls, backs, and ground contact on ordinary buildings a player can approach. Use fixed seeds for plants and material variations. Place detailed models at surveyed anchors. Remove only the covered parts of placeholders at that site. Update support surfaces and collisions at the same time.
- Check the GLB against the editable Blender master. For existing Blender projects, run the [native scene check](city-sandbox-astra/scripts/scene_audit.py) for dependencies first. Keep editable sources or rebuild scripts. Reopen the project and load the result in Three.js. Compare units, orientation, entrances, roofs, materials, and support height by ID. For an open courtyard, cast rays down to confirm a hit on the roof and clear sky above the center. Web playtests need no Blender session or film.
- On the target device at its real aspect ratio, approach buildings, turn, and cross area boundaries quickly. Record position, direction, field of view, and quality. Compare continuous views along the same route before and after. Fix obstructions, flicker, sudden detail changes, and late collisions before expanding. Follow the [loading and performance checks](performance.md) to load detail by area. Test access with prefetch off. For free exploration, check side streets, rooftops, and shorelines off the main route block by block. For close views everywhere, finish coverage cell by cell.
- For moving objects, use a fixed camera to check world travel, local movement, and contact separately. Replay at normal speed from the player view. Track whether a planted foot slides before it lifts, wheels turn and follow slopes, and a boat's wake fades along its previous path after a turn. Camera movement or translation of a whole group alone cannot demonstrate these motions.

## Turn player actions into regression tests

| Common problem | What to do | Siming examples in `frontend-web-ux/tests/` |
| --- | --- | --- |
| A visible route cannot be climbed | Walk and drive allowed vehicles both ways. Inspect collisions, height changes, and support frame by frame. Check the bridge deck and underpass as separate levels. Test upper and lower entrances, save restoration, and exits. | `gate-clearance.test.ts`, `relief.e2e.ts`, `arts-walk.e2e.ts` |
| Vehicles clip through a bridge, stick, or float | Sample wheel support, side clearance, and beam clearance along the rendered mesh. For buses, simulate both directions, detours, and mixed traffic. Verify every vehicle finishes, every stop gets service, and queues clear. | `sport-wheels.test.ts` for wheels, `tunnel-ride.test.ts` for levels, separate tests for buses |
| Flight modes or landings clip through objects | Keep some horizontal speed during takeoff and landing. Detach from the powered vehicle for descent. Show only the player and an automatic chute. Stow the chute on contact and walk. Test roof edges, takeoff after landing, and save restoration. | `flight.e2e.ts`, `rooftops.e2e.ts` |
| Keyboard, mouse, and touch conflict | Click the scene to lock the pointer. Press Esc once to release and again to open the map. Controls must leave the view alone. On phones test drags, buttons, and both orientations. | `pointer-lock.e2e.ts`, `quality.e2e.ts` |
| Overview, street, and map disagree | Reach one place via a share link, search, teleport, sandbox, and restored save. Repeat close and overhead shots from fixed poses. Ensure roads and collisions remain on low quality. | `campus-camera.e2e.ts`, `teleport.e2e.ts`, `views.e2e.ts` |

At handoff, list script checks, browser walks, visual results, and gaps separately. Identify buildings checked individually, those inferred by type, and those seen only from a distance. Siming locations, vehicles, and flight paths are examples only.
