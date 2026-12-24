# City Sandbox Astra for film work

Derived from [City Sandbox Astra 1.3.0](https://github.com/KyrieAI-Lab/city-sandbox-astra/tree/56ddeb5357e42bec987b14a0d05d30a372f8accc), revision `56ddeb5357e42bec987b14a0d05d30a372f8accc`. The five guides and seven scripts below include English translations and labels. The bundle uses the [MIT license](../LICENSE.astra). No separate installation or adjacent repository is required. The examples describe techniques, not a standing commission or evidence for a different place.

## Select only the steps you need

| Situation | Guide and action |
| --- | --- |
| New city, missing or suspect geography | [Base map and input schemas](geodata.md). Run [context_audit.py](../scripts/context_audit.py) before [prepare_blocks.py](../scripts/prepare_blocks.py) and [build_blocks.py](../scripts/build_blocks.py). |
| Flat landmarks, weak streets or bad reflections | [Modeling](modeling.md). Use [shot_budget.py](../scripts/shot_budget.py) to prioritize actual camera and building overlap. |
| Unconvincing animation or uncertain detail | [First-pass review](first-pass.md). Test the subject at its closest visible size. Use [motion_audit.py](../scripts/motion_audit.py) for separate groups. |
| Existing scene, fast flight or interrupted sequence | [Cameras, sampling and recovery](film.md). Run [scene_audit.py](../scripts/scene_audit.py) in a fresh Blender and [frame_audit.py](../scripts/frame_audit.py) for flat PNGs. |
| Adapting an earlier skyline or waterfront project | [Nanshan lessons](nanshan.md). Transfer the tests. Re-establish local scale, materials, route, story and budget. |

## From evidence to an editable scene

1. Define the requested area, observation date, viewing distance, close-up zones and whether free inspection is required. Record three likely weak spots with a reference, camera angle, acceptance criterion and before/after frame. Protect the full requested area even where the camera turns away.
2. Keep outline, terrain, height and façade evidence separate. Preserve source IDs, dates, observation vs inference, licenses and attribution. Resolve geographic offsets before moving buildings. Use metres east/north/up with an explicit origin, horizontal and vertical datum. Check terrain profiles, two known control points and an independent distance. Resolve holes, multipolygons, parts, bridges, tunnels, shorelines, deck heights and water levels. A rooftop DSM and a ground DTM describe different surfaces.
3. Review parks, historic courts, transit structures, canopies and waterfront facilities before extrusion. Check names, use and heights against imagery or drawings. Preserve voids. Use surveyed heights when available and local floor rules for estimates. Replace the same-site placeholder by its anchored model, keep the hierarchy, remove only the covered parts, and check wall thickness, bases, silhouettes, terrace setbacks and openings from street, rear and overhead.
4. In the first test combine a hero, an ordinary neighbor and a hard ground contact. Check entrance recesses, glass and stone, roof detail, markings, abutments, vegetation roots, banks and wakes. Use location-specific ground and reference evidence. Avoid baked-in aerial shadows and flat projection as a substitute for geometry. Use stable IDs and scatter seeds, continuous material and detail levels, and disable stray emissive night effects for daylight.
5. Compare sightlines before polishing. Check the opening at frame one, halfway through the first second and its end. Plan a readable approach, lateral parallax and a deliberate closing slowdown. Link turns by sightline and vanishing point. Smooth translation, angular speed, roll and focal length. Check evaluated geometry and moving objects against the swept camera volume and near plane at subframes. Turn off motion blur in control stills to find real intersections. Give each cut its own camera animation and shutter handles.
6. Test world travel, local articulation and contact separately. At 1080p a 12-pixel walker mostly needs convincing spacing and gait. At 60 pixels and above check foot planting, weight transfer and joint motion closely. Check rolling wheels against speed/radius, lanes, dynamic clearance, wing phases, paddle motion and wake delay. A root transform may pass travel while feet slide. For rigid limbs inspect transforms relative to the torso. Review real playback at delivery size.
7. Resolve flicker in geometry first. Look for coincident surfaces, thin rails, alpha leaves, unstable seeds, reflection changes or detail popping. If temporal filtering is needed, align only within a shot, reject depth discontinuities and moving edges, protect titles and reflections, then recheck the compressed result. Keep native-scene, visual and delivery checks separate.

## Check the flight before committing a batch

For a camera route, animate separate perspective cameras and bind them to the timeline. In Blender's camera coordinates forward is local −Z and up is local +Y. Use a continuous rotation representation through heading wraparound. Smooth the banking curve through entrances and exits. If using the XMU route convention, each sample is `east, north, up, heading, pitch, right roll, focal length`. Angles are degrees. Heading starts at east and increases toward north. The original horizontal filmback is 36 mm. The sample at Blender frame `n` is indexed by `n - shot.first`, including shutter handles. Recheck composition after changing aspect or focal length.

For an exported flight, [screen the route](flight.md#screen-the-whole-route-first) against a static mesh snapshot to locate close passes. Run [flight_audit.py](../scripts/flight_audit.py) over a critical interval. Use the executable and script directory from [the batch instructions](batch.md).

```sh
"$B" -b --factory-startup --disable-autoexec "$SCENE" --python-exit-code 1 \
  -P "$A/flight_audit.py" -- --range 176 187 --steps 2 --out "$WORK/flight.json"
```

The report lists speed, turn rate and intersections. Bound markers separate cuts. Pass `--cuts 181` for a manual cut at frame 181. Set the interval and sample density to suit the scene. Increase subframe counts near roofs, rails and moving subjects. The test probes lens-to-corner rays, near-plane edges and segments between successive sample positions against evaluated viewport geometry. Check reported objects in actual frames. Zero hits cannot prove full swept clearance, render-only geometry, a margin around the camera or shutter safety. Keep geometry, physics and timing checks separate.

## Tools in the two Python environments

Set `A` to this skill's scripts directory, `B` to Blender and `P` to a local Python interpreter. In an empty work directory use foreground commands with new output names. External Python needs Shapely 2.1+ with GEOS 3.10+ for GeoJSON, Pillow for flat PNGs. Blender supplies `bpy`. The detailed guides include PowerShell examples.

```sh
"$P" "$A/context_audit.py" blocks.geojson review.json
# Review exceptions. For projected, origin-relative metres only
"$P" "$A/prepare_blocks.py" blocks.geojson blocks.json --local-m --rules rules.json
"$B" -b --factory-startup --disable-autoexec --python-exit-code 1 \
  -P "$A/build_blocks.py" -- blocks.json whitebox.blend
```

Place and bind real cameras in a **copy** before using the next commands. Replace identifiers and intervals with the actual scene. A projected box is a priority hint with no occlusion test. Recheck near passes with step 1. Select nonperiodic samples, including entry, nearest point and exit.

```sh
"$B" -b --factory-startup --disable-autoexec layout.blend --python-exit-code 1 \
  -P "$A/shot_budget.py" -- blocks.json priorities.json --scene Scene --range 1 60 --starts 1 31 --step 1
"$B" -b --factory-startup --disable-autoexec layout.blend --python-exit-code 1 \
  -P "$A/motion_audit.py" -- --out vehicles.json --match Car --frames 1 6 13 22 30 --expect travel --min-travel 1
```

For movement tests use `deform` for changing local mesh samples, `move` for any world transform and `travel` for horizontal displacement. None proves proper gait, contact or collision clearance. Preserve actual source coverage, unverified areas and artistic estimates.
