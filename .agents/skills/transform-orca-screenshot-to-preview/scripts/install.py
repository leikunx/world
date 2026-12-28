#!/usr/bin/env python3
"""Install, check or remove a user-owned snapshot of the Orca preview skill."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import stat
import tempfile

SOURCE = Path(__file__).resolve().parents[1]
NAME = "transform-orca-screenshot-to-preview"
FILES = ("SKILL.md", "agents/openai.yaml", "scripts/preview.py")
RECEIPT = ".orca-preview-install.json"
BEGIN = f"<!-- {NAME} begin -->"
END = f"<!-- {NAME} end -->"
RULE = f"""

{BEGIN}
仅在 Orca 明确以 Bot 身份启动且主目录是 `~/.orca/bots/<id>/`（含 `bot.json`）时执行。需要把截图交给模型时，先读 `~/.agents/skills/{NAME}/SKILL.md`。先保存原图，在 Bot 主目录运行 `python3 ~/.agents/skills/{NAME}/scripts/preview.py "原图绝对路径"`，每次只传一个成功生成的 JPEG。禁止直接回传原图、敏感截图或 Base64。失败时改读文字。普通终端和其他会话不执行本规则。
{END}
""".encode("utf-8")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def instructions():
    root = Path(os.getenv("CODEX_HOME") or Path.home() / ".codex").expanduser().resolve()
    override = root / "AGENTS.override.md"
    if override.is_file() and override.read_bytes().strip():
        return override
    return root / "AGENTS.md"


def check_snapshot(target, rule_file, text):
    """Avoid replacing other skills, local edits or an unrelated Codex profile."""
    require(not target.is_symlink(), "the installed skill is a symlink")
    if not target.exists():
        require(BEGIN.encode() not in text and END.encode() not in text,
                "found a rule without its matching installation")
        return None
    receipt = target / RECEIPT
    require(receipt.is_file() and not receipt.is_symlink(), "unmanaged skill at " + str(target))
    state = json.loads(receipt.read_bytes())
    require(state["instructions"] == str(rule_file), "installed for another Codex instructions file")
    expected = set(FILES) | {RECEIPT, "agents", "scripts"}
    require(all(not p.is_symlink() and p.relative_to(target).as_posix() in expected
                for p in target.rglob("*")), "unexpected files in the installed skill")
    for name in FILES:
        require(digest((target / name).read_bytes()) == state["digests"][name],
                "local edits in the installed " + name)
    previous = state["rule"].encode("utf-8")
    require(previous.startswith(("\n\n" + BEGIN + "\n").encode()) and
            previous.endswith(("\n" + END + "\n").encode()) and
            text.count(BEGIN.encode()) == text.count(END.encode()) == 1 and previous in text,
            "the managed instructions have been edited")
    return state


def write_rule(path, before, after, remove_empty):
    """Preserve unrelated bytes and permissions, including a missing final newline."""
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        staged = Path(tmp) / path.name
        staged.write_bytes(after)
        staged.chmod(stat.S_IMODE(path.stat().st_mode) if path.exists() else 0o600)
        current = path.read_bytes() if path.exists() else b""
        require(not path.is_symlink() and current == before, "Codex instructions changed during install")
        if not after and remove_empty:
            path.unlink()
        else:
            os.replace(staged, path)


def run(check=False, uninstall=False):
    dest = Path.home() / ".agents" / "skills" / NAME
    path = instructions()
    require(not path.is_symlink(), "refusing to edit a symlinked Codex instructions file")
    old = path.read_bytes() if path.exists() else b""
    original = check_snapshot(dest, path, old)
    if uninstall and original is None:
        return "Already uninstalled"
    if not uninstall and not os.access("/usr/bin/sips", os.X_OK):
        try:
            from PIL import Image
            Image.Resampling.LANCZOS
        except (ImportError, AttributeError) as exc:
            raise ValueError("use Python with Pillow >= 9.1 when sips is unavailable") from exc
    files = {name: (SOURCE / name).read_bytes() for name in FILES}
    state = {
        "instructions": str(path),
        "created": original["created"] if original else not path.exists(),
        "rule": RULE.decode("utf-8"),
        "digests": {name: digest(data) for name, data in files.items()},
    }
    if check:
        require(original == state, "not installed or an update is available")
    if not uninstall and original == state:
        return f"Up to date: {dest} ({path.name})"
    replacement = b"" if uninstall else RULE
    new = old.replace(original["rule"].encode(), replacement) if original else old + RULE
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent, prefix=".orca-install-") as tmp:
        stage, backup = Path(tmp) / "next", Path(tmp) / "previous"
        if not uninstall:
            for name, data in files.items():
                file = stage / name
                file.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                file.write_bytes(data)
                file.chmod(0o600)
            (stage / RECEIPT).write_text(json.dumps(state), encoding="utf-8")
        if original:
            os.replace(dest, backup)
        try:
            if not uninstall:
                os.replace(stage, dest)
            if old != new:
                write_rule(path, old, new, state["created"])
        except BaseException:
            if not uninstall and not stage.exists() and dest.exists():
                os.replace(dest, stage)
            if original:
                os.replace(backup, dest)
            raise
    return f"{'Removed' if uninstall else 'Installed'}: {dest} ({path.name})"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--check", action="store_true", help="verify without writing")
    modes.add_argument("--uninstall", action="store_true", help="remove this snapshot and its rule")
    args = parser.parse_args()
    try:
        print(run(args.check, args.uninstall))
    except (OSError, ValueError, TypeError, KeyError) as exc:
        parser.exit(1, f"Orca preview setup failed: {exc}\n")
