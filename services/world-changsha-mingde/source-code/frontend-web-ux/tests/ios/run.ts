// Use a disposable simulator and a loopback server. The Xcode scheme, results,
// and Safari storage never share a user device or the checked-out project.
import { cp, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApp } from "../../../backend-service/index";

if (process.platform !== "darwin") throw Error("This test needs Xcode and iOS Simulator on macOS.");
const client = resolve(import.meta.dir, "../../../../dist/client");
if (!(await Bun.file(join(client, "index.html")).exists())) throw Error("Build Mingde first.");
const work = await mkdtemp(join(tmpdir(), "mingde-ios-"));
const developer = process.env.DEVELOPER_DIR ?? "/Applications/Xcode.app/Contents/Developer";
const env = {
  ...process.env,
  DEVELOPER_DIR: developer,
  PATH: developer + "/usr/bin:" + process.env.PATH,
  WORLD_XMU_DATA_DIRECTORY: join(work, "siming"),
  WORLD_CHANGSHA_MINGDE_DATA_DIRECTORY: join(work, "mingde"),
};
async function run(args: string[], capture = false) {
  const child = Bun.spawn(["xcrun", ...args], {
    cwd: work,
    env,
    stdout: capture ? "pipe" : "inherit",
    stderr: "inherit",
  });
  const text = child.stdout ? await new Response(child.stdout).text() : "";
  if (await child.exited) throw Error("Failed to run xcrun " + args[0] + " " + args[1]);
  return text.trim();
}

const runtimes = JSON.parse(await run(["simctl", "list", "runtimes", "-j"], true)).runtimes as {
  identifier: string;
  isAvailable: boolean;
  version: string;
}[];
const installed = runtimes.filter(
  (r) => r.isAvailable && r.identifier.includes(".iOS-") && parseInt(r.version) >= 26,
);
const runtime =
  process.env.IOS_RUNTIME ??
  installed.find((r) => r.version === "26.0")?.identifier ??
  installed.at(-1)?.identifier;
if (!runtime || !installed.some((r) => r.identifier === runtime))
  throw Error("Install an iOS 26 or newer simulator runtime with Xcode.");
console.log("iOS test artifacts", work);
await cp(join(import.meta.dir, "QA.xcodeproj"), join(work, "QA.xcodeproj"), { recursive: true });
const source = await Bun.file(join(import.meta.dir, "CampusUITests.swift")).text();
const service = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: await createApp(client) });
// The OS boot notification can arrive long before Safari can navigate.
// A separate origin lets XCTest check each new WebKit process without
// priming the campus cache, scripts, graphics context or local storage.
const probe = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (request.method !== "GET" || !/^\/[a-f0-9-]{36}$/i.test(path))
      return new Response(null, { status: 404 });
    console.log("Safari probe requested", new Date().toISOString());
    return new Response(
      `<!doctype html><meta name="viewport" content="width=device-width">
        <title>Browser check</title><p></p>
        <a href="${service.url.origin}/?route=R12&amp;view=first&amp;prefetch=0">木刻与南院</a>
        <script>requestAnimationFrame(() => requestAnimationFrame(() =>
          document.querySelector("p").textContent = "Ready ${path.slice(1)}"))</script>`,
      { headers: { "Content-Type": "text/html; charset=UTF-8", "Cache-Control": "no-store" } },
    );
  },
});
let device = "";
try {
  // Each test opens its own start URL on this ephemeral server.
  // Only an Xcode run started by hand uses the default QA port.
  await Bun.write(
    join(work, "CampusUITests.swift"),
    source
      .replace("http://127.0.0.1:5334", service.url.origin)
      .replace('let probeOrigin = ""', `let probeOrigin = "${probe.url.origin}"`),
  );
  device = await run(
    [
      "simctl",
      "create",
      "Mingde QA " + process.pid,
      "com.apple.CoreSimulator.SimDeviceType.iPhone-17",
      runtime,
    ],
    true,
  );
  console.log("Disposable iPhone", device, runtime);
  await run(["simctl", "bootstatus", device, "-b"]);
  await run([
    "xcodebuild",
    "-scheme",
    "CampusUITests",
    "-project",
    "QA.xcodeproj",
    "-derivedDataPath",
    "derived",
    "-destination",
    "platform=iOS Simulator,id=" + device,
    "-parallel-testing-enabled",
    "NO",
    "-resultBundlePath",
    "Safari.xcresult",
    "test",
  ]);
} finally {
  await probe.stop(true);
  await service.stop(true);
  if (device) {
    await run(["simctl", "shutdown", device]).catch(() => {});
    await run(["simctl", "delete", device]);
  }
}
