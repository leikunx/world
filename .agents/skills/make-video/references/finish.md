# Finish, verify and hand off

## Keep changes in the cheapest layer

| Change | Reuse | Revisit |
| --- | --- | --- |
| Another viewing size, codec or bitrate | Clean graded master or lossless plates | Resize once, composite for the target, encode, compare and decode |
| Titles, subtitles, music, voice or credits | Clean frames and timeline | Font or soundtrack rights, overlays, beats, mix, mux and sync |
| New cut order or duration | Approved shots and handles | Exposure at joins, speed, title and sound cues, chapters and final frame count |
| Changed geometry, subject, materials or camera | Unaffected shot revisions with original receipts | Affected frames, reflected shadows, visibility, shutter neighbors, transitions and dependent effects |

For a pure remux, map streams explicitly and copy only compatible streams. A stream-copy trim can start at a neighboring keyframe. Use a frame-accurate edit when required. Burned-in text needs a clean source or original plates. Do not assume a clean movie contains audio. Keep a sound master on the same zero-based clock. For audio replacement, measure input duration and offset before encoding and inspect both ends. Blind truncation can hide a timing error.

## Local tools

Use a suitable existing environment or a private virtual environment. From the World root, set `WORK` to an ignored working directory. External Python 3.13 and Blender 4.5 LTS are a tested pairing. Blender supplies its own Python. Status and timeline checks use the standard library. Install only what is needed. Keep the service's package files and global Python unchanged.

```sh
V="$PWD/.agents/skills/make-video"
A="$V/scripts"
python3.13 -m venv "${WORK:?Set WORK}/.venv"
P="$WORK/.venv/bin/python"
"$P" -m pip install 'av>=19' imageio-ffmpeg
# Only for flat PNG validation, city preprocessing or the complete smoke test
"$P" -m pip install pillow 'shapely>=2.1'
```

On Windows use the venv's `Scripts/python.exe` and PowerShell's call operator. [video.py](../scripts/video.py) uses PyAV for full decode and FFmpeg with libx264 and zscale for encoding. The packaged FFmpeg from imageio-ffmpeg can work without a system installation. Check the actual build before a long encode. The local filesystem must support hard links for publishing the verified MP4. Put temporary work and the destination on a local volume.

## From a native batch to a checked MP4

Use [batch.md](batch.md) for the receipt format. A **contiguous verified interval** is required. Keep the exact rational fps. Frame 1, or the first selected frame, plays at time zero. The helper accepts RGB16 display-referred plates for a standard SDR viewing workflow. It writes a single edition with explicit limited-range BT.709 conversion and signaling, H.264 High, 4:2:0, fast start and a keyframe at each camera switch. Compare with the actual approved grade. Use the project color pipeline for scene-linear, HDR or custom displays.

```sh
# Example from a completed 360-frame 1920×1080 batch at 30 fps
batch="$WORK/master-v1"
"$P" "$A/video.py" status "$batch"
"$P" "$A/video.py" encode "$batch" "$WORK/review.mp4" --range 142 146
"$P" "$A/video.py" encode "$batch" "$WORK/clean.mp4"
"$P" "$A/video.py" verify "$WORK/clean.mp4" --size 1920 1080 --frames 360 --fps 30 --audio none
```

For a version with audio, pass `--audio "$WORK/mix.wav"` to `encode` with a new output name. Supply a zero-based, aligned file for the selected time span. The helper decodes the audio and writes AAC stereo at 48 kHz. Verify with `--audio required`. The encoder checks the receipt again against each PNG as it goes through the pipe. A gap, changed frame or existing output stops publication. Its receipt checks cover native batches. The optional [timeline check](xmu.md) covers source mapping for mixed edits.

Use `verify` independently of Blender with the dimensions, frame rate and count from the brief. This profile expects an MP4 file brand, square pixels, an untransformed image and 48 kHz stereo AAC when sound is present. A QuickTime MOV can share the same decoder. A rotation or pixel aspect flag can change the displayed picture even with identical H.264 packets. For intentionally different targets, check their own delivery specification.

## Change only the soundtrack

For an already approved H.264 picture track, skip Blender and copy the video packets. This example adds the original score to the silent XMU edit. Use a fresh work path. Confirm the mix covers exactly the intended timeline, review metadata for privacy and rights, and set the edition title explicitly. Retain required attribution. Replace the inputs, title and delivery targets for other films.

```sh
D="$PWD/services/world-xmu/not-code/runtime/world-xmu-cycles-fpv"
MASTER="$D/XMU-FPV-Clean-1080p.mp4"
MIX="$D/Production/Soundtrack.wav"
FF="$("$P" -c 'import imageio_ffmpeg as i; print(i.get_ffmpeg_exe())')"
out="${WORK:?Set WORK}/review-sound.mp4"
"$FF" -nostdin -v error -xerror -n -i "$MASTER" -i "$MIX" \
  -map 0:v:0 -map 1:a:0 -map_metadata 0 -map_chapters 0 -c:v copy \
  -metadata title="Between Mountains and Sea · Xiamen University · Music, No On-Screen Text" \
  -c:a aac -ar 48000 -ac 2 -b:a 192k -movflags +faststart "$out"
"$P" "$A/video.py" verify "$out" --frames 2880 --fps 30 --size 1920 1080 \
  --audio required --copy-of "$MASTER"
```

`--copy-of` compares the encoded video payload and chapter names and times, in addition to the full delivery check. Expect 15 chapters here. A blanket `-map_metadata -1` can erase chapter titles even with `-map_chapters 0`. If metadata needs redaction, supply reviewed chapter metadata and check the result again. Listen for the correct mix and sync before moving the export into a delivery folder.

## Editorial review

- Keep titles, credits, original or licensed music and effects on separate layers. Time them from shot boundaries. Protect recognizable landmarks, faces, signs, edges and mobile safe areas. Design an icon from each landmark's silhouette when requested. Premultiply alpha before resizing overlays. Preserve a clean version if requested or useful for later edits.
- Compare uncompressed shots with the **decoded** output at 100%, normal playback speed and phone size. Check the first second, fastest passage, glass, wires, leaves, faces, title entrances, all cuts and the final slowdown. Look for freezes, duplicate frames, seams, black frames, clipping, shifts in contrast and unstable edges. Match repaired shots to their neighbors. Use another device or decoder when compatibility matters.
- A full decode checks dimensions, frame count, exact video PTS, codec, format, color flags, keyframes at batch cuts and basic audio timing. It cannot prove physical motion, artistic quality, rights, matching source imagery or audible sync. Check actual sound near the opening, cuts and end against visible events. If chapters are present, seek to every boundary and verify its first image and keyframe. For Apple delivery, play in QuickTime or test AVFoundation on the iOS Simulator. Use a dedicated test device, and close only the devices and processes created for the task.
- Reopen the editable scene in a fresh background process with auto-execution disabled. Compare the expected active camera, geometry, markers, materials and dependencies. Render a few frames from the relocated package out of order. Compare decoded pixels against the corresponding source frames. Record hardware and differences. A movie playing in Blender proves only playback.

## Handoff and recovery

Keep final deliverables separate from work files. Supply the requested MP4 first. Keep the editable .blend, dependency manifest or acquisition instructions, shot and cue tables, frame provenance, source licenses, settings, checksums, limitations and optional clean/audio companions with the delivery as appropriate. Keep private reference material local. For a long job, record the batch path, revision, last verified intervals, staging, active process and log, estimated work left and next useful command.

To answer a path request, scope the list to explicit delivery or production folders, skip virtual environments, secret material, game saves and unrelated projects, and place indexes **outside** the indexed folder. Verify that every listed path still exists. For a clean delivery directory containing only intended artifacts, this prints one absolute path per file.

```sh
"$P" - "${DELIVERY:?Set DELIVERY to the clean delivery directory}" <<'PY'
from pathlib import Path
import sys
base = Path(sys.argv[1]).expanduser().resolve(strict=True)
if not base.is_dir() or base == Path(base.anchor):
    raise SystemExit("Choose the intended delivery directory")
for file in sorted(base.rglob("*")):
    if file.is_file() and not file.is_symlink() and not any(
        p.startswith(".") or p == "__pycache__" for p in file.relative_to(base).parts
    ):
        print(file)
PY
```

## Test this skill offline

With the dependencies above and Blender available, run `BLENDER="${BLENDER:-blender}" "$P" -B "$V/tests/test_workflow.py" -v`. The temporary fixture builds a courtyard with an interior hole, cameras and a moving block. It exercises all seven original utilities, a camera rig at 30000/1001 fps, a blocked path, an eight-frame CPU render, interruption and restart, rejection of changed samples and plates, audio encoding, chapter checks and a full MP4 decode. It also tests altered display, container and audio metadata on copied picture tracks. Without `BLENDER` in the environment, running the Python test directly selects only the planning and integrity unit checks. No maps, user models, cloud account or existing shot are required.
