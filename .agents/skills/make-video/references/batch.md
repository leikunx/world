# A measured, resumable Cycles run

## Decide before rendering

Check the actual output version, shot list and device. A preview can answer a framing question. A short **final-setting** trial answers the cost question. Render the fastest passage, close railing or glass, vegetation, far view, both sides of a cut and the ending. Include consecutive frames under normal shutter. Count trial frames toward the master only when they share the final settings and provenance.

Use inclusive frame ranges. For an unretimed cut list, count each source interval as `end - start + 1`, subtract overlapped frames once, then divide by the exact frame rate. Use a rational such as `30000/1001` where applicable. Keep the requested duration and all audio cues on this clock.

1. Measure startup and warm frame time, file sizes, peak memory and free space on the intended device. Separate fast and slow shots. Weigh seconds per camera by the **remaining** frame count for that camera. Report an uncertainty range using slow samples and flag unsampled shots. Include loading, passes, staging, assembly, encoding and review time separately.
2. Compare the estimate with available time and storage. An hourly rate times projected compute hours estimates compute expense only. Count storage, egress and retries separately if relevant. No automatic cloud fallback. Use a small time-boxed group first when the budget is tight. The stop is between frames, so allow for the longest single frame.
3. If over budget, look for accepted plates, unchanged shots and completed edits. Then compare a lighter **native** configuration on the same difficult frames. Try persistent data, less PNG compression, denoising, sample or bounce changes in a separate candidate. Change frame count, requested engine, direct-render requirements or output specification only with authority. For an expressly permitted mixed approach see [XMU](xmu.md).

## Workstation commands

Use a **working copy** with an animated camera and valid lighting. The included renderer targets a saved Blender 4.5 Cycles scene, opaque square-pixel output, packed stills, and baked, deterministic animation. Use the scene's own audited workflow for linked assets, external simulations, EXR passes, transparency, stereoscopy, custom compositing, edit strips or a different engine. The renderer cannot prove cache independence. Check fonts, drivers, simulation caches and geometry nodes before reuse. Save edits to a new project revision. Do not run code embedded in an untrusted file.

Run from the World root in a POSIX shell. Set `BLENDER` to the executable, `SCENE` to the working .blend, `WORK` to an ignored workspace and `DEVICE` to an available Cycles backend. On macOS look inside `Blender.app/Contents/MacOS/Blender` in either Applications directory. For a standalone copy use the actual skill path for `V`. Use `-S` with the scene name after the file when a .blend contains several scenes.

```sh
V="$PWD/.agents/skills/make-video"
A="$V/scripts"
B="${BLENDER:-blender}"
mkdir -p "${WORK:?Set WORK}"
"$B" --background --factory-startup --disable-autoexec "${SCENE:?Set SCENE}" \
  --python-exit-code 1 -P "$A/scene_audit.py" -- --out "$WORK/scene.json"
```

Read the report. A still file on disk is an external dependency until packed. Confirm the project is the intended revision and check the camera markers. The audit writes only to a fresh path. For the following example use a scene covering frames 1–360. Replace the range and pilot indices with the real ones. Keep the function arguments identical on resume. For previews alone, use a separate batch and add e.g. `--size 640 360 --samples 2` for a 16:9 scene. Omit those flags to use the scene's saved pixels, percentage and samples.

```sh
batch="$WORK/master-v1"
world_video_render() {
  "$B" --background --factory-startup --disable-autoexec "$SCENE" \
    --python-exit-code 1 -P "$A/render_batch.py" -- \
    --batch "$batch" --device "${DEVICE:?Set DEVICE}" --range 1 360 "$@"
}
world_video_render --plan
world_video_render --frames 1,15,30,142-146,275,358-360 --minutes 5
python3 "$A/video.py" status "$batch"
```

`--plan` reads the scene and hashes existing pairs without creating a batch. Choose an explicit `METAL`, `CUDA`, `OPTIX`, `HIP`, `ONEAPI` or `CPU`. Verify actual device use in the log. The helper enables matching devices and persistent data. Capture verbose output under the work directory and review the exit code and `PLAN`, `FRAME_OK` and `TIME_LIMIT` lines. If a pilot exits at the limit, inspect the count before resuming. Pass `--hourly RATE` to status only if a real rate is known. A status report can succeed with gaps. Only zero conflicts and an empty `missing` field cover the entire interval.

After the trial passes and the estimate fits, request the next group. Adjust the limits to actual hardware and available time.

```sh
world_video_render --missing --limit 60 --minutes 15
python3 "$A/video.py" status "$batch"
```

Use the same command for more groups as needed. `--missing` alone requests **all** remaining frames. Keep one writer per batch. Review the earliest complete range and encode it with [video.py](finish.md) while later frames are still pending.

## Read the estimate

`remaining_by_camera` counts gaps. The time and PNG forecasts weight each camera's samples by that count. Cameras without a sample use the overall mean and appear in `unsampled_cameras`. Test those before trusting the estimate. `remaining_seconds_at_sample_extremes` substitutes the fastest and slowest observed times for each camera. Future times can fall outside that span, particularly after shader warm-up or under memory pressure. A single sample gives no spread.

Reserve time for scene load, full receipt scans, compositing, encoding and verification. For a fixed deadline divide the available render seconds by the missing frame count. Compare the resulting seconds per frame with a warm trial before choosing the master settings. For example, two hours of rendering for 2,880 missing frames allows 2.5 seconds per frame. A 22-second setting would need a different plan. Recheck after each representative group.

## What can be reused

- Each batch binds the saved .blend digest, renderer revision, actual backend, Blender build, camera switches, frame range, resolution, rate and render choices. Moving an identical packed file is fine. An unrelated change to a .blend can conservatively invalidate the batch. Keep the old batch intact.
- The renderer decodes each PNG, writes a receipt, then renames the pair together into `frames/000123/`. A crash may leave `.incoming-*`. Reconcile the running process and staging before retrying. Staging is never an accepted frame. Missing folders can be regenerated. For a conflict preserve the suspect pair outside the batch, investigate before moving anything, and recover only the affected indices. A changed source or settings requires a separate batch. Stored checksums detect accidental drift, not hostile replacement.
- For a **flat** PNG sequence use [frame_audit.py](../scripts/frame_audit.py) with a trusted manifest as described in [film](film.md). Keep a version ID from the original producer. An intact PNG alone cannot establish its camera or source. Unlisted files need provenance review. Do not manufacture a trusted manifest from a suspect directory.
- Keep a separate edit decision list mapping output ranges to qualified sources and their versions. Retime, filter and transition dependencies extend beyond the pixels that changed. For a one-frame temporal radius, a fix to 1–39 also affects 40 if it is in the same shot. Rebuild the edit and affected handles, check the join against neighboring frames and preserve the earlier master. Never filter across a cut.
