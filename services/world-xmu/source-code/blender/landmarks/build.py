"""Run in Blender 4.5 LTS from the service root. See not-code/landmarks.md."""

import argparse
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
SERVICE = HERE.parents[2]
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("site", choices=("jiannan", "ziqin"))
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--detail", action="store_true")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    if args.site == "jiannan":
        from jiannan_hall import build
    else:
        from ziqin_hall import build
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    m = build()
    if args.detail:
        if (
            bpy.context.scene.get("siteCode") != m.key
            or bpy.context.scene.get("stage") != "white"
        ):
            raise RuntimeError("Open the matching white model first.")
        from finishes import emit, refine

        refine(m)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    stage = "detail" if args.detail else "white"
    m.save(out / (m.key + "-" + stage + ".blend"), not args.detail)
    if args.detail:
        emit(m, out)
    (out / (m.key + "-shell.json")).write_text(m.data(), encoding="utf-8")


if __name__ == "__main__":
    main()
