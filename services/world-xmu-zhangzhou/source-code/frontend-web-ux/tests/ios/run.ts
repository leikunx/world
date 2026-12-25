// Use a disposable simulator and a loopback server. The Xcode scheme, results,
// and Safari storage never share a user device or the checked-out project.
import { cp, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApp } from "../../../backend-service/index";
import { previewCampus } from "@libraries/xmu-multiplayer/preview";

if (process.platform !== "darwin") throw Error("This test needs Xcode and iOS Simulator on macOS.");
const client = resolve(import.meta.dir, "../../../../dist/client");
if (!(await Bun.file(join(client, "index.html")).exists())) throw Error("Build Zhangzhou first.");
const work = await mkdtemp(join(tmpdir(), "zhangzhou-ios-"));
const developer = process.env.DEVELOPER_DIR ?? "/Applications/Xcode.app/Contents/Developer";
const env = {
  ...process.env,
  DEVELOPER_DIR: developer,
  PATH: developer + "/usr/bin:" + process.env.PATH,
  WORLD_XMU_DATA_DIRECTORY: join(work, "siming"),
  WORLD_XMU_ZHANGZHOU_DATA_DIRECTORY: join(work, "zhangzhou"),
};
async function run(args: string[], capture = false) {
  const opening = args[0] === "simctl" && (args[1] === "openurl" || args[1] === "launch");
  const booting = args[0] === "simctl" && args[1] === "bootstatus";
  const child = Bun.spawn(["xcrun", ...args], {
    cwd: work,
    env,
    timeout: booting ? 600_000 : opening ? 90_000 : undefined,
    stdout: capture || booting ? "pipe" : "inherit",
    stderr: opening ? "pipe" : "inherit",
  });
  const [text, issue, code] = await Promise.all([
    child.stdout ? new Response(child.stdout).text() : "",
    child.stderr ? new Response(child.stderr).text() : "",
    child.exited,
  ]);
  // A timed-out simulator request may already be in Safari. Only a real
  // GET on the local server can confirm arrival before the UI test.
  if (opening && (child.signalCode === "SIGTERM" || /NSPOSIXErrorDomain, code=60\b/.test(issue))) {
    console.warn("Waiting for Safari after a slow", args[1]);
    return "";
  }
  if (booting && /Status=3,\s*isTerminal=YES\b|\bData Migration Failed\b/i.test(text))
    throw Error("Simulator migration failed before Safari started.\n" + text);
  if (code || child.signalCode)
    throw Error(
      "Failed to run xcrun " + args[0] + " " + args[1] + (issue ? "\n" + issue.trim() : ""),
    );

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
await cp(join(import.meta.dir, "CampusUITests.swift"), join(work, "CampusUITests.swift"));
const serve = await createApp(client);
let opened = false;
let signal: () => void;
const arrival = new Promise<void>((resolve) => {
  signal = resolve;
});
const service = previewCampus("zhangzhou", {
  data: env.WORLD_XMU_ZHANGZHOU_DATA_DIRECTORY,
  hostname: "127.0.0.1",
  port: 0,
  async fetch(req) {
    const response = await serve(req);
    const url = new URL(req.url);
    if (
      !opened &&
      req.method === "GET" &&
      url.pathname === "/sky-view" &&
      !url.search &&
      response.ok &&
      req.headers.get("user-agent")?.includes("iPhone")
    ) {
      opened = true;
      signal();
      console.log("Simulator reached the local campus");
    }
    return response;
  },
});
let device = "";
try {
  device = await run(
    [
      "simctl",
      "create",
      "Zhangzhou QA " + process.pid,
      "com.apple.CoreSimulator.SimDeviceType.iPhone-17",
      runtime,
    ],
    true,
  );
  console.log("Disposable iPhone", device, runtime);
  await run(["simctl", "bootstatus", device, "-b"]);
  // Only retry navigation during a cold SpringBoard start. XCUITest
  // itself runs once and owns every interaction and rendering assertion.
  for (let attempt = 1; attempt <= 3 && !opened; attempt++) {
    await run(["simctl", "launch", device, "com.apple.mobilesafari"]);
    if (attempt > 1) await Promise.race([arrival, Bun.sleep(2000)]);
    if (opened) break;
    await run(["simctl", "openurl", device, service.server.url.href + "sky-view"]);
    await Promise.race([arrival, Bun.sleep(8000 * attempt)]);
  }
  if (!opened) throw Error("No request for the local campus from the test iPhone");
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
  await service.stop();
  if (device) {
    await run(["simctl", "shutdown", device]).catch(() => {});
    await run(["simctl", "delete", device]);
  }
}
