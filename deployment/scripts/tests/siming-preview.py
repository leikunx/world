"""Confirm the local preview serves the replayed archive and its requested revision."""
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


# Resolve the browser from the application's frozen install. Check the actual
# response bodies, including the reload, against the bytes from the archive.
PREVIEW = """
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const [origin, index] = process.argv.slice(2);
const expected = readFileSync(index);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const visit of ["open", "reload"]) {
    const response = visit === "open" ? await page.goto(origin) : await page.reload();
    if (!response?.ok() || response.url() !== origin + "/" ||
        !(await response.body()).equals(expected)) {
      throw new Error("Preview did not serve the archived page on " + visit);
    }
    console.log("Verified archived index.html on", visit);
  }
} finally {
  await browser.close();
}
"""


def run(package, revision):
    service = Path(__file__).resolve().parents[3] / "services/world-xmu"
    release = package / "replay/release"
    dist = release / "dist"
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
                print("Verified local preview revision", revision, flush=True)
                subprocess.run(["node", "--input-type=module", "-", origin, str(dist / "client/index.html")],
                               input=PREVIEW, text=True, cwd=service, env=env, check=True, timeout=120)
            finally:
                server.terminate()
                try:
                    server.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    server.kill()


if __name__ == "__main__":
    run(Path(sys.argv[1]).resolve(strict=True), sys.argv[2])
