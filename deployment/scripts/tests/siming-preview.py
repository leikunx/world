"""Use the replayed Siming client and isolated saves to exercise cold and returning players."""
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
from urllib.error import URLError
from urllib.request import urlopen


def run(package, revision):
    service = Path(__file__).resolve().parents[3] / "services/world-xmu"
    release = package / "replay/release"
    dist = release / "dist"
    (dist / "models.json").write_bytes((package / "models.json").read_bytes())
    with tempfile.TemporaryDirectory(prefix="siming-preview-") as data:
        with socket.socket() as web, socket.socket() as api, socket.socket() as social:
            for sock in (web, api, social):
                sock.bind(("127.0.0.1", 0))
            ui, backend, live = [str(s.getsockname()[1]) for s in (web, api, social)]
        env = dict(os.environ, BUILD_OUTPUT_ROOT=str(dist), WORLD_XMU_DATA_DIRECTORY=data,
                   BACKEND_VERSION_FILE=str(release / "version.json"), VITE_PORT=ui,
                   WORLD_XMU_LIVE_PORT=live, PORT=backend)
        origin = "http://127.0.0.1:" + ui
        with subprocess.Popen(["bun", "--no-env-file", "source-code/development-automation/preview.ts"],
                              cwd=service, env=env, stdin=subprocess.DEVNULL) as server:
            try:
                deadline = time.monotonic() + 25
                while True:
                    if time.monotonic() > deadline or server.poll() is not None:
                        raise RuntimeError("Local preview unavailable")
                    try:
                        with urlopen(origin + "/api/version", timeout=2) as reply:
                            if json.load(reply)["commitId"] != revision:
                                raise RuntimeError("Wrong local preview revision")
                        break
                    except URLError:
                        time.sleep(0.15)
                subprocess.run(["node", "source-code/frontend-web-ux/tests/release-loading.mjs", origin,
                                "--only", "walkOnDemand,readOnReturn"], cwd=service, env=env, check=True, timeout=240)
            finally:
                server.terminate()
                try:
                    server.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    server.kill()


if __name__ == "__main__":
    run(Path(sys.argv[1]).resolve(strict=True), sys.argv[2])
