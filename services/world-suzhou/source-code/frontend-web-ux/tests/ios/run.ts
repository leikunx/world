// Use a disposable simulator and a loopback server. The Xcode scheme, results,
// and Safari storage never share a user device or the checked-out project.
import { iosRuntime, withTestPhone } from "@libraries/development-automation/ios-simulator";
import { cp, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApp } from "../../../backend-service/index";

if (process.platform !== "darwin") throw Error("This test needs Xcode and iOS Simulator on macOS.");
const client = resolve(import.meta.dir, "../../../../dist/client");
if (!(await Bun.file(join(client, "index.html")).exists())) throw Error("Build Suzhou first.");
const work = await mkdtemp(join(tmpdir(), "suzhou-ios-"));
const developer = process.env.DEVELOPER_DIR ?? "/Applications/Xcode.app/Contents/Developer";
const env = {
  ...process.env,
  DEVELOPER_DIR: developer,
  PATH: developer + "/usr/bin:" + process.env.PATH,
  WORLD_XMU_DATA_DIRECTORY: join(work, "siming"),
  WORLD_SUZHOU_DATA_DIRECTORY: join(work, "suzhou"),
};
async function run(args: string[], capture = false) {
  const child = Bun.spawn(["xcrun", ...args], {
    cwd: work,
    env,
    stdout: capture ? "pipe" : "inherit",
    stderr: "inherit",
  });
  const [text, code] = await Promise.all([
    child.stdout ? new Response(child.stdout).text() : "",
    child.exited,
  ]);
  if (code) throw Error("Failed to run xcrun " + args[0] + " " + args[1]);

  return text.trim();
}
const runtime = await iosRuntime(run, {
  minimum: 26,
  preferred: "26.0",
  override: process.env.IOS_RUNTIME,
});
console.log("iOS test artifacts", work);
await cp(join(import.meta.dir, "QA.xcodeproj"), join(work, "QA.xcodeproj"), { recursive: true });
await withTestPhone(run, async ({ boot, test, onCleanup }) => {
  const service = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: await createApp(client) });
  onCleanup(() => service.stop(true));
  await boot("Suzhou QA " + process.pid, runtime);
  // Open the local page from the test runner after SpringBoard has finished
  // starting. Keep the random isolated server port out of the source file.
  const source = await Bun.file(join(import.meta.dir, "SuzhouUITests.swift")).text();
  await Bun.write(
    join(work, "SuzhouUITests.swift"),
    source.replace("http://127.0.0.1:5338/", service.url.href),
  );
  await test("SuzhouUITests");
});
