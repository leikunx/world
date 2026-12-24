# From still views to a moving camera

First check whether a compatible animated project already exists. Reuse it when the brief calls for its exact lighting, animated subjects and cut timing. For a static model or a revised route, [build_flight.py](../scripts/build_flight.py) adds one editable perspective camera per take in a **new** Blender project. It also writes the sampled path to `route.json`. It uses Blender 4.5's Python and NumPy. It produces no rendered frames.

## Try the XMU route from the checkout

The [camera controls](../assets/xmu-flight.json) contain the timed positions, angles and lenses for 15 takes. The original sandbox has inspection cameras, a different aspect ratio, and reference photos. The following commands replace the bound camera markers in a copy and leave the original files untouched. Run from the World root. Set `BLENDER` to the executable if it is outside PATH.

```sh
V="$PWD/.agents/skills/make-video"
A="$V/scripts"
B="${BLENDER:-blender}"
X="$PWD/services/world-xmu"
mkdir -p "$X/not-code/runtime"
WORK="$(mktemp -d "$X/not-code/runtime/flight.XXXXXX")"
printf 'Keep this work directory for resume: %s\n' "$WORK"
"$B" -b --factory-startup --disable-autoexec "$X/models/xmu-sandbox.blend" \
  --python-exit-code 1 -P "$A/build_flight.py" -- "$V/assets/xmu-flight.json" \
  --size 1920 1080 --replace-markers --omit-backdrops --out "$WORK/rig"
SCENE="$WORK/rig/flight.blend"
"$B" -b --factory-startup --disable-autoexec "$SCENE" --python-exit-code 1 \
  -P "$A/scene_audit.py" -- --out "$WORK/scene.json"
"$B" -b --factory-startup --disable-autoexec "$SCENE" --python-exit-code 1 \
  -P "$A/flight_audit.py" -- --range 176 187 --steps 2 --out "$WORK/turn.json"
```

For a shorter cut, append `--shots gate book` to the **builder** command with a fresh destination. This selects the first ten seconds. Other combinations restart at frame 1. Use the new route for all frame ranges, title positions and audio cues. Check the new joins. On resume, set `WORK` to the previous directory and reuse its saved `SCENE`. Rebuilding the rig can change its file digest.

Review the reported dependencies, camera cuts and [path checks](city.md#check-the-flight-before-committing-a-batch). The full route has 2,880 frames at 30 fps. The gate gives way to the library at frame 181. For a cheap framing check choose a supported device and run just twelve small images across this cut.

```sh
DEVICE=CPU  # Use METAL on a compatible Apple GPU
"$B" -b --factory-startup --disable-autoexec "$SCENE" --python-exit-code 1 \
  -P "$A/render_batch.py" -- --batch "$WORK/scout" --device "$DEVICE" \
  --range 176 187 --size 640 360 --samples 2 --missing --minutes 3
python3 "$A/video.py" status "$WORK/scout"
```

Repeat the same render command for any remaining gaps. With the [finishing environment](finish.md#local-tools) ready, run `"$P" "$A/video.py" encode "$WORK/scout" "$WORK/scout.mp4"` after the twelve frames pass. Inspect the decoded clip. This checks camera direction, timing and composition. It inherits the sandbox's lighting, terrain, static actors and render settings. The [finished film](xmu.md) adds its own lighting, environment, animation and postproduction. For a production run, review the working scene, set the intended shutter and grade, and time a [separate final-size trial](batch.md).

## Screen the whole route first

For a mostly static metre-scale scene, use the [clearance check](../scripts/route_clearance.py) on the saved flight and its own sampled route. Set a margin for the shot, camera body and near plane. One metre is an example. Here a centred half-frame shutter needs a quarter frame of motion on each side.

```sh
"$B" -b --factory-startup --disable-autoexec "$SCENE" --python-exit-code 1 \
  -P "$A/route_clearance.py" -- "$WORK/rig/route.json" \
  --margin 1 --spacing 0.125 --handle 0.25 --out "$WORK/clearance.json"
```

This checks distance to triangle surfaces at one scene time, including evaluated mesh instances and nonuniform scale. It follows the linear intervals between baked positions in each take. A hard cut never joins two positions. The report records the nearest sample within the search radius. A null value means no surface was found within that radius. A distance within the margin plus half a sample interval flags the frame for review and exits nonzero. Inspect the saved report before changing the path. A script error with no report is a failed check.

The supplied XMU route gave 22,023 positions in about 14 seconds on one workstation. Its closest sample on that sandbox was near the footbridge at frame 2340, about 1.35 m from the surface. A 1.5 m margin flagged both the bridge and a tunnel exit. Recheck after changing any assets, terrain or camera controls.

The screen cannot detect being deep inside a closed solid, animation between snapshots, render-only foliage, viewport differences or a different interpolation. It reads the route, so manually changed Blender keys invalidate the result. Start in a verified open space. Check first and last views, then run [flight_audit.py](../scripts/flight_audit.py) on moving subjects, tight passes and flagged intervals. Include the adjacent frames. Verify motion blur and obstructions in decoded test frames before a long batch.

## Author another route

Create a new JSON file in the work directory. Each control has eight values in order.

| Values | Meaning |
| --- | --- |
| `t` | Seconds since this shot started. Start at zero. The last time is the exclusive end, on an exact frame boundary. |
| `x, y, z` | East, north and height in metres relative to the project's origin. Height includes terrain elevation. |
| `heading, pitch, roll` | Degrees from east toward north, up from horizontal, and bank to the right. Unwrap headings, e.g. 358 → 362. |
| `lens` | Focal length in mm on a horizontal 36 mm sensor. |

```json
{
  "fps": 30,
  "shots": [
    {"id": "court", "name": "Courtyard", "keyframes": [
      [0, -6, -24, 12, 75, -18, 0, 27],
      [1,  0, -20, 10, 90, -16, 2, 26],
      [2,  6, -17,  9, 107, -14, 0, 25]
    ]}
  ]
}
```

Replace the model, controls and dimensions in the builder command. Use the real scale and origin of the new site. Omit both special flags unless needed. `--replace-markers` detaches old camera cuts in the copy. `--omit-backdrops` clears inspection backgrounds and images from empties held only in render-hidden collections. Images used by materials remain. Review any remaining external dependencies separately. Keep the original project and reference media.

The builder samples natural cubic splines through the controls. It uses negative local Z for the lens and positive Y for up, keeps adjacent quaternion signs consistent and adds two shutter keys before and after each take. Spline overshoot can clip a roof between clear control points. Check fast, tight and low passes at subframes. Use a custom rig for vertical looks or a different projection. The script takes its inputs from `keyframes` and recalculates `points`. Editing a sampled point alone has no effect on the next build.
