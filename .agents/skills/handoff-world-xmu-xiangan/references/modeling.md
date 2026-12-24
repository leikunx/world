# Build an editable campus model from footprints

Use the scripts in [City Sandbox Astra 1.3.0](../../city-sandbox-astra/SKILL.md) included in this repository. See the [upstream release](https://github.com/KyrieAI-Lab/city-sandbox-astra/tree/56ddeb5357e42bec987b14a0d05d30a372f8accc) for the original. Use Astra for offline Blender work. Check loading, selection, and physics in the game.

## Run a test outside the project

Follow the [setup guide](../../world-setup-project-env/references/blender.md) for Blender 4.5.18 LTS and external Python 3.13. Set `BLENDER` and `XMU_PYTHON` to absolute paths. External Python needs Shapely 2.1+ and GEOS 3.10+. Blender's own Python provides `bpy`. In `services/world-xmu`, run `bun install --frozen-lockfile` with Bun 1.4.2 to provide Three.js for the check. Return to the **World repository root**.

```sh
"$XMU_PYTHON" .agents/skills/handoff-world-xmu-xiangan/scripts/check-whitebox.py
```

Use the same script in Windows PowerShell.

```powershell
& $env:XMU_PYTHON .agents/skills/handoff-world-xmu-xiangan/scripts/check-whitebox.py
if ($LASTEXITCODE -ne 0) { throw "Check the model toolchain" }
```

The [test](../scripts/check-whitebox.py) writes a fictional courtyard only in a temporary directory. It checks filtering by building use, whitebox creation, reopening, dependencies, and GLB export. The [Three.js check](../scripts/check-glb.mjs) tests source IDs, orientation, dimensions, and ray hits. Look for `PASS test-court`. Ground at 4 m, building height of 12 m, and a roof at 16 m are test values.

## Build the Xiang’an whitebox

Read the [first test shots](../../city-sandbox-astra/references/first-pass.md) and [geodata guide](../../city-sandbox-astra/references/geodata.md). List the three details most likely to look wrong, the viewing distance, and how to check each one. Check gate clearance from a low camera, slopes and foundations from the side, and courtyards and shorelines from above. Keep a coverage map of the full site. Pick a small area with a landmark, ordinary buildings, and a waterfront road for the first close-up.

1. Prepare a buildings-only `FeatureCollection`. Assemble OSM relations, outer rings, courtyards, and detached parts first. Resolve duplicates, partial overlaps, and `building:part`. Supply only closed `Polygon` or `MultiPolygon` features. Give each feature a stable, unique `id`. If `properties.source_id` is present, it must match. Convert raw OSM results before sending them to the whitebox script.
2. Record `building` or `use`, `ground_m`, `ground_source`, `height`, `height_source`, and `min_height`. Measure the top and bottom from local ground level. The third coordinate cannot replace a ground measurement. Missing ground data produces `flat_test`. Find evidence for that elevation before detailing. With only `building:levels`, use local examples to prepare `--rules rules.json` with `floor_m` per use. If the floor count is also missing, supply a supported `fallback_m` and flag the estimate.
3. Run the example below from the repository root. It assumes `data/survey/blocks.geojson` in the new service uses local east and north coordinates in meters, with the origin subtracted. Keep the original geographic files. For an initial test with WGS84 longitude and latitude, replace `--local-m` with `--origin` followed by longitude and latitude. Recheck the control points. Adjust the `--special` pattern to match the language and tags in your source.

```sh
S="$PWD/.agents/skills/city-sandbox-astra/scripts"
INPUT="$PWD/services/world-xmu-xiangan/data/survey/blocks.geojson"
OUT="$(mktemp -d)"
"$XMU_PYTHON" "$S/context_audit.py" "$INPUT" "$OUT/review.json" \
  --special 'gymnasium|swimming pool|grandstand|covered bridge|gatehouse|waterside pavilion'
```

Fill in `decision`, `reference`, and `change` for each item in a copy of the report. Correct building use, eave height, and open space under raised structures. Run the check again on the revised input. Use `--zones` for waterfronts and special sites in the same coordinates. The scripts create new files, so choose a fresh output directory for each run.

```sh
"$XMU_PYTHON" "$S/prepare_blocks.py" "$INPUT" "$OUT/blocks.json" --local-m
"$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 \
  -P "$S/build_blocks.py" -- "$OUT/blocks.json" "$OUT/white.blend"
"$BLENDER" -b --factory-startup --disable-autoexec "$OUT/white.blend" \
  --python-exit-code 1 -P "$S/scene_audit.py" -- --out "$OUT/audit.json"
```

Check `meta.objects`, `meta.parts`, `whitebox_source_ids`, `whitebox_holes`, and `missing`. A single source with multiple parts can produce several objects. When an existing landmark covers a whole source, append `--reserve` and the path to a file containing an array of string IDs after the output path in the `build_blocks.py` command. Verify the reserved IDs and placement anchors. Split IDs before a partial replacement. This script extrudes buildings only. Add terrain, roads, and outdoor spaces separately.

## Add detail, assemble the scene, and export for the web

- Follow the [modeling guide](../../city-sandbox-astra/references/modeling.md) for each landmark and nearby building visible up close. Inspect rear walls, roofs, porches, open passages, and what blocks the view from the street. Use separate collections for terrain, water, roads and bridges, buildings, vegetation, and moving elements. Preserve parent relationships, stable IDs, and seeds for instances. Use surveyed anchors to replace each whitebox in place. Check for duplicate volumes, floating objects, and intersections.
- Read Siming's [pipeline.py](../../../../services/world-xmu/source-code/blender/pipeline.py), [building projects](../../../../services/world-xmu/models/README.md), and [assembly guide](../../../../services/world-xmu/models/SANDBOX.md). Implement `white → detail → audit` and the `sandbox.py` assembly step inside the Xiang’an service. Replace fixed map names, landmark counts, model paths, and validation tables. Check the output root first. Running the Siming rebuild directly would overwrite its assets.
- Keep editable `.blend` files, build scripts, and the source index. Reopen the assembly in a new process and run `scene_audit.py`. Inspect the main scene, cameras, external dependencies, materials, and rendered frames. Export the whitebox, buildings, grounds, and required colliders separately. Load only the GLBs the webpage needs.
- A Y-up export converts Blender meters `(east, north, up)` to Three.js `(east, up, -north)`. Do not flip axes again on load. Read back one ground control point, one roof, and one courtyard in both tools. Compare the values. Record source IDs, anchors, mesh counts, dimensions, SHA-256, and version. Check for duplicates and stale colliders.
- Repeat the first shots from low, backlit, close, and overhead views. Check street views and angles off the planned route. For animation, inspect travel, local motion, and contact separately. Use `motion_audit.py` in Blender.
- For a requested film, read [aerial shots and resumable rendering](../../city-sandbox-astra/references/film.md). Check visible objects with `shot_budget.py`, try the hardest continuous section first, and run `frame_audit.py` for missing frames. Play back the finished film separately. For web work, finish with a playthrough in a real browser.
