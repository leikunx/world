"""Check a batch, encode a verified range or independently decode an MP4."""

import argparse
import hashlib
import json
import math
import os
import shutil
import struct
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

import video_batch as batch
from video_batch import require

# FFmpeg stores an optional display matrix as native 16.16 and 2.30 fixed-point values.
IDENTITY = struct.pack("=9i", 1 << 16, 0, 0, 0, 1 << 16, 0, 0, 0, 1 << 30)


def status(root, hourly=None):
    info = batch.job(root)
    s = info["settings"]
    valid, missing, conflicts = batch.inspect(
        root, info, range(s["first"], s["last"] + 1)
    )
    report = {
        "version": info["version"],
        "verified": len(valid),
        "total": s["last"] - s["first"] + 1,
        "missing": batch.ranges(missing),
        "conflicts": conflicts,
        "free_bytes": shutil.disk_usage(root).free,
        "staging": [d.name for d in root.glob(".incoming-*")],
    }
    if not conflicts:
        report.update(batch.forecast(s, valid, missing))
        if hourly is not None and "remaining_seconds" in report:
            require(math.isfinite(hourly) and hourly >= 0, "Invalid price")
            report["estimated_compute_cost"] = round(
                hourly * report["remaining_seconds"] / 3600, 3
            )
    return report


def audio_check(path, seconds):
    import av

    with av.open(str(path)) as reader:
        require(len(reader.streams.audio) == 1, "Expected one audio track")
        stream = reader.streams.audio[0]
        rate = stream.codec_context.sample_rate
        require(rate and rate > 0, "Invalid audio sample rate")
        samples = 0
        for frame in reader.decode(audio=0):
            require(
                frame.pts is not None and frame.sample_rate == rate,
                "Audio timestamps or rate changed",
            )
            require(
                abs(frame.pts * frame.time_base * rate - samples) <= 1,
                "Audio discontinuity",
            )
            samples += frame.samples
        # An AAC decoder can return a padded final packet. Check presentation duration too.
        span = (
            stream.duration * stream.time_base
            if stream.duration is not None
            else Fraction(samples, rate)
        )
        pad = 1024 if stream.codec_context.name == "aac" else 1
        require(
            abs(span - seconds) <= Fraction(1, 1000) + Fraction(1, rate)
            and -1 <= samples - round(seconds * rate) <= pad,
            "Audio length does not match timeline",
        )
        return {
            "codec": stream.codec_context.name,
            "hz": rate,
            "channels": stream.codec_context.channels,
            "decoded_samples_per_channel": samples,
        }


def picture_track(path):
    """Read compressed pictures and chapter cues independently of container offsets and audio."""
    import av

    with av.open(str(path)) as reader:
        require(len(reader.streams.video) == 1, "Expected a single picture track")
        digest = hashlib.sha256(reader.streams.video[0].codec_context.extradata or b"")
        chapters = [
            (
                cue["start"] * Fraction(cue["time_base"]),
                cue["end"] * Fraction(cue["time_base"]),
                cue["metadata"].get("title", ""),
            )
            for cue in reader.chapters()
        ]
        for packet in reader.demux(video=0):
            if packet.size:
                digest.update(packet.size.to_bytes(8, "big"))
                digest.update(packet)
    return digest.hexdigest(), chapters


def verify(path, frames, fps, size, audio="optional", cuts=(), copy_of=None):
    import av

    fps = Fraction(fps)
    require(frames > 0 and fps > 0 and min(size) > 0, "Invalid delivery target")
    if copy_of:
        require(
            not path.samefile(copy_of), "Choose the original and a different export"
        )
        original, cues = picture_track(copy_of)
        current, observed = picture_track(path)
        require(original == current, "Video payload changed during the edit")
        require(cues == observed, "Chapter times or names changed during the edit")
    with av.open(str(path)) as reader:
        # MOV and MP4 share a demuxer. A QuickTime file passes a format-name check alone.
        brand = reader.metadata.get("major_brand", "")
        require(
            "mp4" in reader.format.name.split(",")
            and (
                brand.startswith("iso")
                or brand in {"mp41", "mp42", "avc1", "M4V ", "MSNV", "dash"}
            )
            and len(reader.streams.video) == 1,
            "Expected an MP4 with one video stream",
        )
        stream = reader.streams.video[0]
        codec = stream.codec_context
        require(
            codec.name == "h264" and codec.pix_fmt == "yuv420p",
            "Expected H.264 yuv420p",
        )
        require((codec.width, codec.height) == tuple(size), "Wrong dimensions")
        require(stream.sample_aspect_ratio == 1, "Expected square pixels")
        require(
            stream.average_rate == fps, f"Expected {fps} fps, got {stream.average_rate}"
        )
        require(
            (
                codec.colorspace,
                codec.color_primaries,
                codec.color_trc,
                codec.color_range,
            )
            == (1, 1, 1, 1),
            "Expected BT.709 matrix, primaries and transfer, limited range",
        )
        require(len(reader.streams.audio) <= 1, "More than one soundtrack")
        has_audio = bool(reader.streams.audio)
        require(
            audio == "optional" or has_audio == (audio == "required"),
            "Wrong audio presence",
        )
        count = 0
        keys = set()
        for f in reader.decode(video=0):
            matrix = f.side_data.get("DISPLAYMATRIX")
            require(
                matrix is None or bytes(matrix) == IDENTITY,
                f"Unexpected display transform at frame {count}",
            )
            require(
                not f.is_corrupt and (f.width, f.height) == tuple(size),
                f"Bad decoded frame {count}",
            )
            require(
                f.pts is not None and f.pts * f.time_base == count / fps,
                f"Unexpected PTS at {count}",
            )
            if f.key_frame:
                keys.add(count)
            count += 1
        require(count == frames, f"Expected {frames} frames, decoded {count}")
        require(
            stream.duration is not None
            and stream.duration * stream.time_base == frames / fps,
            "Unexpected presentation duration",
        )
        require(set(cuts) <= keys, "A camera cut lacks a keyframe")
    result = {
        "frames": count,
        "fps": str(fps),
        "seconds": float(frames / fps),
        "size": size,
        "keyframes": len(keys),
        "sha256": batch.sha(path),
        "bytes": path.stat().st_size,
    }
    if has_audio:
        result["audio"] = audio_check(path, frames / fps)
        require(result["audio"]["codec"] == "aac", "Expected AAC")
        require(
            result["audio"]["hz"] == 48000 and result["audio"]["channels"] == 2,
            "Expected 48 kHz stereo audio",
        )
    if copy_of:
        result.update(unchanged_video=True, matched_chapters=len(cues))
    return result


def ffmpeg():
    # Check the installed tools before a long encode. Prefer an already working system binary.
    import av

    require(hasattr(av, "open"), "Install PyAV for full decode verification")
    candidates = [shutil.which("ffmpeg")]
    try:
        from imageio_ffmpeg import get_ffmpeg_exe

        candidates.append(get_ffmpeg_exe())
    except (ImportError, RuntimeError):
        pass
    for exe in dict.fromkeys(candidates):
        if not exe:
            continue
        filters = subprocess.run(
            [exe, "-hide_banner", "-filters"], capture_output=True, check=False
        )
        encoders = subprocess.run(
            [exe, "-hide_banner", "-encoders"], capture_output=True, check=False
        )
        if b" zscale " in filters.stdout and b" libx264 " in encoders.stdout:
            return exe
    raise ValueError(
        "Need FFmpeg with zscale and libx264. Check PATH or install imageio-ffmpeg."
    )


def stream_frame(root, entry, sink):
    """Recheck the bytes sent to FFmpeg in case a plate changed after preflight."""
    path = batch.frame_dir(root, entry["frame"]) / "frame.png"
    digest = hashlib.sha256()
    size = 0
    with path.open("rb") as image:
        for chunk in iter(lambda: image.read(1024 * 1024), b""):
            digest.update(chunk)
            size += sink.write(chunk)
    require(
        size == entry["bytes"] and digest.hexdigest() == entry["sha256"],
        f"Frame {entry['frame']} changed after preflight",
    )


def encode(root, output, interval=None, audio=None, crf=17):
    require(
        output.suffix.lower() == ".mp4"
        and not output.exists()
        and not output.is_symlink(),
        "Provide a fresh .mp4 output path",
    )
    info = batch.job(root)
    s = info["settings"]
    a, b = interval or (s["first"], s["last"])
    require(s["first"] <= a <= b <= s["last"], "Outside the batch range")
    valid, missing, conflicts = batch.inspect(root, info, range(a, b + 1))
    require(
        not missing and not conflicts,
        f"Unavailable frames {batch.ranges(missing)}. Conflicts {conflicts}",
    )
    fps = Fraction(s["fps"])
    n = len(valid)
    cuts = [0] + [k - a for k, _ in s["cameras"] if a < k <= b]
    times = ",".join(f"{float(index / fps):.9f}" for index in cuts)
    if audio:
        audio_check(audio, n / fps)
    require(1 <= crf <= 51, "Use CRF 1–51")
    # Stream consecutive, checked PNGs once. No staging copy, glob order or implicit gap filling.
    cmd = [
        ffmpeg(),
        "-nostdin",
        "-loglevel",
        "error",
        "-xerror",
        "-n",
        "-f",
        "image2pipe",
        "-framerate",
        str(fps),
        "-c:v",
        "png",
        "-i",
        "pipe:0",
    ]
    if audio:
        cmd += [
            "-i",
            str(audio.resolve()),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:a",
            "aac",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-b:a",
            "192k",
        ]
    else:
        cmd += ["-an"]
    cmd += [
        "-map_metadata",
        "-1",
        "-vf",
        (
            "format=gbrp16le,zscale=dither=error_diffusion:matrixin=gbr:matrix=709:"
            "primariesin=709:primaries=709:transferin=709:transfer=709:rangein=full:"
            "range=limited:chromal=left,format=yuv420p,setsar=1"
        ),
        "-c:v",
        "libx264",
        "-profile:v",
        "high",
        "-preset",
        "medium",
        "-crf",
        str(crf),
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-color_range",
        "tv",
        "-movflags",
        "+faststart",
        "-force_key_frames",
        times,
    ]
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".movie-", dir=output.parent) as tmp:
        path = Path(tmp) / "checked.mp4"
        with subprocess.Popen([*cmd, str(path)], stdin=subprocess.PIPE) as proc:
            for entry in valid:
                stream_frame(root, entry, proc.stdin)
            proc.stdin.close()
            require(proc.wait() == 0, "FFmpeg failed, existing outputs unchanged")
        result = verify(
            path,
            n,
            fps,
            (s["width"], s["height"]),
            "required" if audio else "none",
            cuts,
        )
        os.link(path, output)
        return {
            **result,
            "path": str(output.resolve()),
            "version": info["version"],
            "range": [a, b],
        }


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="action", required=True)
    check = sub.add_parser(
        "status", help="Check all receipts and estimate missing work"
    )
    check.add_argument("batch", type=Path)
    check.add_argument(
        "--hourly", type=float, help="Optional local estimate in your units per hour"
    )
    export = sub.add_parser(
        "encode", help="Encode a complete inclusive interval, then decode it"
    )
    export.add_argument("batch", type=Path)
    export.add_argument("output", type=Path)
    export.add_argument("--range", type=int, nargs=2, metavar=("FIRST", "LAST"))
    export.add_argument(
        "--audio", type=Path, help="Audio trimmed to this interval, starting at zero"
    )
    export.add_argument("--crf", type=int, default=17)
    test = sub.add_parser(
        "verify", help="Fully decode a BT.709 H.264 MP4 against independent targets"
    )
    test.add_argument("movie", type=Path)
    test.add_argument("--frames", type=int, required=True)
    test.add_argument("--fps", type=Fraction, required=True)
    test.add_argument("--size", type=int, nargs=2, required=True)
    test.add_argument(
        "--copy-of",
        type=Path,
        metavar="ORIGINAL",
        help="For audio-only edits, require identical video packets and chapter cues",
    )
    test.add_argument(
        "--audio", choices=["none", "required", "optional"], default="optional"
    )
    args = p.parse_args()
    if args.action == "status":
        result = status(args.batch, args.hourly)
    elif args.action == "encode":
        result = encode(args.batch, args.output, args.range, args.audio, args.crf)
    else:
        result = verify(
            args.movie,
            args.frames,
            args.fps,
            args.size,
            args.audio,
            copy_of=args.copy_of,
        )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return int(bool(result.get("conflicts")))


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (ValueError, OSError, KeyError, ImportError) as exc:
        sys.exit(f"Video check failed: {exc}")
