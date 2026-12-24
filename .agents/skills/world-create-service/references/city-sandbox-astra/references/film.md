# Cameras, timing, and render recovery

Use the [first review guide](first-pass.md) to choose matching photos, viewing distances, and evidence of motion. Start with details people can see in the final image.

Set `$B` to the Blender executable and `$S` to this skill's scripts directory. Run the examples from the project directory. Replace the sample frame ranges with real ones.

## Check the source scene separately from the movie

```powershell
& $B --background --factory-startup --disable-autoexec "district.blend" --python-exit-code 1 -P "$S/scene_audit.py" -- --out check.json
```

This read-only report lists scenes, active cameras, timeline markers, resolution, mesh objects, face counts before modifiers, whitebox source counts, file images, libraries, movies, and sound. An `external` file exists at its current path and still needs to travel with the project. A `packed` file is embedded.

Check fonts, simulation caches, image sequences, drivers, and external scripts separately. Check the compositor, camera, and frame settings in the scene you plan to render. Make sure an existing movie strip will not replace the 3D render. If the project relies on trusted scripts, review them first and explain what disabling automatic execution may change.

## Design the shots

- Set the output aspect ratio, frame rate, duration, preview budget, and viewing distance first. For a daytime flight similar to Nanshan, native 2560×1440 at 30 fps with EEVEE is a useful starting point. For different specifications, recalculate the camera, action, particles, shutter, and transitions from the target frame count. Label interpolated frames accurately.
- Check the first frame, midpoint, and end of the first second. Show a recognizable landmark, a clear silhouette, and foreground parallax immediately. Try rising from a low position or passing close to a building. Check obstructions, direction, and arrival time. Keep the main subject visible while conveying speed.
- Vary shot sizes and locations. Give each move a direction, whether skimming water, looking up, passing between buildings, circling a tower, following a bridge, or looking back. Keep speed continuous, turns smooth, and roll controlled. Check the shot axis, focal length, duration, and acceleration together. For tight passes, check the camera volume, near plane, space swept between positions, modifiers, and moving objects. A cinematic route is unsuitable as a real flight plan.
- Find cuts in matching clouds, beams, columns, eaves, water, or turns. Match speed and vanishing points across the cut. Record source and output frame ranges, extra frames at both ends, and the camera version for every clip. With no retiming or holds, the final frame count is the sum of clip lengths minus all overlaps. Check the shutter at clip boundaries. Add camera keys beyond the cut if needed to keep camera jumps out of motion blur.

### Time high-speed passes to the beat

- Mark the main beats in the music. Plan turn entry, acceleration, and exit along the camera path. Use rivers, corridors, and gaps between buildings for speed changes. Give the viewer enough time to recognize the crown, lintel, or arch of the main structure. Continue along the same path when it can reach the next landmark.
- Before a full render, test consecutive frames at output size near glass edges, dense louvers, and doorways. Compare native frames, the retimed sequence, and the final encode. If lines shake only after retiming, check depth boundaries and reprojection. Adjust the 3D camera timing and render missing positions first. Avoid stretching building outlines with low-resolution depth maps.
- Sample color from adjacent frames only within a shot, on the same surface, and at a consistent depth. Keep the current outline. Exclude newly revealed surfaces, objects blocking the view, and lettering. Check displacement, angular speed, focal length, and mask changes on both sides of a cut. Watch at normal speed and step through individual frames. List sections where tracking is unreliable.

## Render lossless frames and resume safely

1. Test complex close-ups, distant plants, the fastest passage, glass, and the last second at delivery size. Measure peak resource use and elapsed time. Watch motion for instability. Choose sampling, shadows, and shutter settings from playback. A past GPU speed or a 48-sample test in one area is specific to that test.
2. Group frames into batches. Record hashes of the project and external files, Blender version, engine, device, camera animation, resolution, frame rate, samples, color settings, and frame range. Combine these into a stable version ID. Start a new version for the affected work if a model, camera, or render setting changes. Reuse 3D frames for edits confined to post-production.
3. Prefer one render environment per shot. For approved cloud jobs, upload only permitted assets needed for the job. Exclude credentials, private voice references, and unrelated files. Compare the same frame across devices first. Use the budget and authorization for this project. Permissions from an earlier project do not carry over.
4. Write each frame to a unique temporary name on the same volume. Finish writing, decode it, and verify it before moving it into place without replacing a good frame. Record the SHA-256 from the render machine, version, frame number, and device. Transfer small batches and verify each on arrival. After interruption, count local, in-flight, and returned frames. Separate missing, unlisted, wrong-size, corrupt, and conflicting files. Isolate conflicts before combining work from different devices.

```powershell
python "$S/frame_audit.py" "frames" --start 1 --end 300 --width 2560 --height 1440 --version "run-07" --manifest "run-07.json"
```

Use external Python with Pillow. Set `--digits 4` and `--prefix` to match the filenames. The manifest has the form `{"version":"run-07","sha256":{"0001.png":"64 hexadecimal digits for this file"}}`. Use a trusted independent record for the hashes. Without a manifest, omit both `--version` and `--manifest` to check only PNG structure, dimensions, and decoding.

Exit code 0 means the selected checks passed. Code 1 means review is needed. Code 2 indicates invalid arguments or a bad manifest. Review `retry_ranges` as candidates for rendering again and investigate `unlisted` entries. The script leaves files alone and cannot verify the camera content. Check EXR channels and color separately.

### Test repeatability

Check a saved project and a rebuild from clean inputs separately. Compare source IDs, topology, vertices, window assignments, cameras, and subject animation. Start new processes and render the opening, ending, nearby trees, bridge deck, and glass in different orders. Record mean and maximum differences in decoded pixels and the local fraction of pixels with large differences. A cold start can change shading, edges, and motion blur. Check neighboring frames. A matching signature covers only the sample. It cannot guarantee identical pixels across devices or visual quality in another city.

## Fix the scene before treating residual flicker

- Check each shot for duplicate whiteboxes, coplanar faces, depth precision, alpha textures on leaves, shadows, gridshells, glass reflections, subpixel structures, changing random values, and sudden instance or LOD changes. Keep leaf clusters and tree forms stable. Reduce fine branch repetition where needed. Smooth roughness changes and adjust material sampling. Inspect consecutive frames before grading.
- For persistent tree shadow flicker, align motion in neighboring frames of the same shot. Filter by hue, brightness difference, and confidence in visibility. Apply limited brightness smoothing. For a bridge deck, use actual camera matrices, known deck elevations, and reprojection onto a series of planes. Protect moving vehicles, towers, cables, edges, and highlights. Never blend across camera cuts. Check each frame for ghosting, lag, and lost detail.
- Recompute only changed frames, affected neighboring filters, and transition caches. For example, changing frames 1–39 with a temporal filter of radius 1 also requires new post-processing for frame 40. Check color at boundaries between devices. Keep trial paths separate from the final camera table.
- Retain the original lossless sequence, post-production scripts, and edit list. Check cuts, opening readability, bridge surfaces, and the ending speed. Verify the decoded frame count, constant frame spacing, sound sync, and color. To check image preservation, compare corresponding decoded frames instead of whole containers. Regional differences tell you about the locations and times measured. Check the rest of the film separately.
