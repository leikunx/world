# Spot an artificial look in the first review

Use this guide for detailed cities and aerial films, especially when a scene built from good maps still looks like a toy. Try the shot most likely to fail at the actual delivery size. Keep before and after images at the same frame or position. Copy this table into the project review.

| Area and subject | Reference and confidence | Closest part of the main shot | Height on screen and time in view | Side or rear view | Visible problem | Fix | Same view and sequence checked |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Main landmark or ordinary neighbor | | | | | | | |
| Road, bridge deck, or trees along the route | | | | | | | |
| People, birds, vehicles, boats, or water | | | | | | | |

## Start with the hardest views

1. Select local photos for a distant view, a close pass by an ordinary building, and a street view. Record scale cues such as windows, road width, floor height, and the size of people next to vehicles. Check what blocks the first route. Compare two sightlines on the same base map to see which landmarks can appear together. Among dense towers, try a sideways opening move and change direction before adjusting focal length. The first second should show clear movement between the subject and foreground.
2. Mark the areas that need fine detail, the surroundings that provide parallax, and the distance. Give each ordinary block, shoreline, and ground area a stable source ID. Prioritize detail by screen size and time in view. Sample rear facades, roofs, and unseen alleys evenly across the detailed areas. For close inspection from any direction, use a grid to check all four sides of buildings and the streets. Leave untested cells blank.
3. Watch a short full-resolution sequence at the normal shutter setting. Check one matching frame with motion blur off to inspect structure. Adjust geometry, speed, and distance before exposure and fog. Review a 100% crop, full-screen playback at normal speed, and playback on a small display. Check separation from the background and any abrupt camera stop within half a frame of either end.
4. Extract the same views from the encoded film. Check fine lines, dark areas, shadows, and tree crowns. Compare similar shots from an approved film at the same display size if available. Score landmark outlines, the depth of ordinary facades, light and shade, signs of life, and timing separately. Mark missing shot types as untested when comparing cities. A single good image tells you little about repeatability across a scene.

## Spend time on what people can see

Estimate screen height as `object height × focal length in pixels ÷ depth along the camera axis`. Full perspective projection is more accurate. Tilt, rotation, and occlusion can make bounding boxes overestimate size. Check actual frames. The ranges below are starting points for a full-body pedestrian at 1080p. Move up a level for enlarged playback, slow passes, and close-ups. Scale the thresholds with output height.

- **Below about 12 pixels**, check group scale, spacing, direction, and contrast. Even rows of colored dots and people standing in traffic are more obvious than missing fingers.
- **At about 12–60 pixels**, show shoulders and hips turning in opposite directions, a supporting leg and a swinging leg, a clear silhouette, and a cast shadow. Match travel to stride length and cadence. Vary gait phase, clothing, pauses, and direction.
- **Above about 60 pixels or during a long tracking shot**, add convincing joints, shoes, hair, and layers of clothing. For a main subject, use a licensed, well-proportioned rig or refine the skeleton and deformation. Follow one foot from contact to lift. It should barely slide during the planted phase. For rowing, show hands gripping the oar, shoulders and back working, the blade entering the water, the drive, and recovery. The rower must change pose relative to the deck. Rework poor motion or replace the asset. For a skyline film, choose a distance that suits the available assets and state that close views of people remain untested.
- **Birds and other flying animals** need a timing difference between shoulder, wrist, and wing tip. Allow short glides. Track body center and wingspan across frames. If travel per frame times the shutter fraction approaches one wingspan, adjust the relative flight direction, reduce speed at the closest pass, or increase separation. Keep motion blur while fixing the speed.
- **Water** needs a broad flow direction, fine ripples, reflections at shallow viewing angles, and contact with the shore. Follow the bow wave, waterline, stern, and spreading wake. Moored boats should move gently with the waves. A tapered trail following a distant vessel can work. Up close, the wake should lag, turn, and decay along the actual path, driven by the paddle or propulsion system. A scrolling texture represents only one layer of flow.
- **Vehicles** should follow lanes and turns with enough clearance. Check collisions with buildings, vehicles passing through one another, synchronized rows, and objects appearing or vanishing in view. When wheels are visible, use vehicle speed divided by tire radius for angular speed. Check steering angle and inner and outer turning radii. Use the same height reference for all traffic and the road. Reserve simple moving boxes for distant views.

## Check motion in Blender

Use a saved copy. Replace the example object names with names from your scene. Choose irregular intervals that cover entry, closest approach, exit, and changes in action. Keep all frame numbers within the scene range.

```powershell
$B = "blender"
$S = "path/to/city-sandbox-astra/scripts"
& $B -b --factory-startup --disable-autoexec city.blend --python-exit-code 1 -P "$S/motion_audit.py" -- --out walkers.json --match "Pedestrian|Walker" --frames 11 15 21 24 30 38 --expect deform --limit 0
& $B -b --factory-startup --disable-autoexec city.blend --python-exit-code 1 -P "$S/motion_audit.py" -- --out boats.json --match "BoatHull|Ferry" --frames 4 11 27 43 --expect travel --min-travel 1
```

The script reads evaluated meshes in the current view layer. By default it samples up to 48 objects per group, evenly spaced by name, and up to 96 points per object. Use `--scene` to choose the scene, `--limit 0` to select all matches, and `--samples` for more points. Separate moored boats, gliding animals, standing people, and active characters into appropriate groups.

| Result | What changed in the sample |
| --- | --- |
| `unchanged` | Nothing detected |
| `transform_only` | World transform only |
| `shape_only` | Local mesh points only |
| `transform_and_shape` | Both |

Moving the camera does not change these categories. The default mode reports results. Choose a check that matches the intended motion.

- `--expect deform` writes a report and fails if local shape does not change.
- `--expect move` checks the world matrix. Rotation or scaling in place can pass. Inspect `world_shift` for translation.
- `--expect travel --min-travel 1` checks vehicles and vessels. Adjust the threshold for the expected distance over the sample. `horizontal_m` is the largest horizontal displacement of the object origin from the first sample, multiplied by the scene unit scale. The check assumes Z up and converts Blender units to meters with that scale. It excludes pure vertical motion. Check drift and return trips separately. Fix the configuration if matches are empty or samples invalid.

A passenger moving only with a parent will show `transform_only`. For rigid limbs, compare each child's transform relative to the torso and inspect the joints on screen. Changing topology or point order, sampling the same phase, excluded view layers, missing caches, material-only motion, and Geometry Nodes instances can affect the result. Inspect prototypes or realize instances in a temporary copy. Protect the original.

Projected box sizes ignore occlusion. The tool reports unknown sizes for near-plane crossings, panoramas, and cropped output. Use reported frames to find the problem, then review the final images. Even if poses change, check contact, speed, composition, alignment, intersections, and sliding feet.

## Test two kinds of city separately

**Glass towers.** Distinguish buildings by their crowns, setbacks, facets, through-openings, and bases. Backlight openings to check depth and look for intersecting facade layers. Include ground-floor entrances, canopies, recessed windows, corner details, podiums, rooftop plant rooms, and nearby ordinary buildings. Reflections should change with the camera and facade direction. Use tree shadows, windows, doors, and lanes for scale. Check walkway connections, stairs, and clearance at bridge piers. A centerline or footpath width may describe just one path. Cross-check the full deck width against real views and design documents.

**Historic waterfronts.** Match irregular bays, wall thickness, stone joints, window recesses, tide marks, eaves, and roof tiles to actual facades. Break up repeated forms with structural changes and wear. During a close pass, inspect how wall bases and dock piles meet the water, then check people and boats. Rigid rocking, duplicated people, and a single noise pattern are signs that the scene needs more work. Test waterfront realism separately from glass towers.

**Both settings.** Vary tree species, age, branching, canopy width, and planting site. Keep greenery clear of lanes, structures, and decks. Use stable scatter seeds and detail levels throughout a shot. Set foliage density for the closest view. Watch moving views filled with leaves, repeated mullions, and deck markings. Fix overlapping surfaces, thin planes, and subpixel shimmer first. See [cameras and recovery](film.md).
