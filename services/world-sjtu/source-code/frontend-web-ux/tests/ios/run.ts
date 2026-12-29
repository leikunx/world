// Use a disposable simulator and, by default, a loopback server. The Xcode scheme, results,
// and Safari storage never share a user device or the checked-out project.
import {
  iosRuntime,
  safariXcrun,
  withTestPhone,
} from "@libraries/development-automation/ios-simulator";
import { cp, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApp } from "../../../backend-service/index";

if (process.platform !== "darwin") throw Error("This test needs Xcode and iOS Simulator on macOS.");
const client = resolve(import.meta.dir, "../../../../dist/client");
const publicTest = process.env.SJTU_IOS_PUBLIC === "1";
if (!publicTest && !(await Bun.file(join(client, "index.html")).exists()))
  throw Error("Build SJTU Minhang first.");
if (process.env.SJTU_TEST_OUTPUT) await mkdir(process.env.SJTU_TEST_OUTPUT, { recursive: true });
const work = await mkdtemp(join(process.env.SJTU_TEST_OUTPUT ?? tmpdir(), "sjtu-minhang-ios-"));
const developer = process.env.DEVELOPER_DIR ?? "/Applications/Xcode.app/Contents/Developer";
const env = {
  ...process.env,
  DEVELOPER_DIR: developer,
  PATH: developer + "/usr/bin:" + process.env.PATH,
  WORLD_XMU_DATA_DIRECTORY: join(work, "siming"),
  WORLD_SJTU_DATA_DIRECTORY: join(work, "sjtu-minhang"),
};
const run = safariXcrun((args, options) =>
  Bun.spawn(["xcrun", ...args], { cwd: work, env, ...options }),
);
const runtime = await iosRuntime(run, { minimum: 26, override: process.env.IOS_RUNTIME });
console.log("iOS test artifacts", work);
await cp(join(import.meta.dir, "QA.xcodeproj"), join(work, "QA.xcodeproj"), { recursive: true });
await cp(join(import.meta.dir, "CampusUITests.swift"), join(work, "CampusUITests.swift"));
const serve = await createApp(client);
let visits = 0,
  walks = 0;
let connected!: () => void;
const opened = new Promise<void>((resolve) => {
  connected = resolve;
});
await withTestPhone(run, async ({ boot, test, onCleanup }) => {
  const service = publicTest
    ? undefined
    : Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        async fetch(request) {
          const url = new URL(request.url);
          if (request.method === "GET" && url.pathname === "/") walks++;
          if (request.method === "GET" && url.pathname === "/sky-view") {
            console.log("Safari visit", ++visits, url.pathname + url.search);
            connected();
          }
          if (/^\/assets\/(?:changfeng|rig-|gltf-)/.test(url.pathname)) {
            const response = await serve(request);
            console.log("Safari actor", new Date().toISOString(), url.pathname, response.status);
            return response;
          }
          return serve(request);
        },
      });
  if (service) onCleanup(() => service.stop(true));
  const url = new URL("/sky-view", service?.url ?? "https://world-sjtu.leikunx.com");
  console.log("Test service", url.href);
  const device = await boot("SJTU Minhang QA " + process.pid, runtime);
  for (let attempt = 1; attempt <= 3 && !visits; attempt++) {
    if (attempt > 1) await run(["simctl", "launch", device, "com.apple.mobilesafari"]);
    await run(["simctl", "openurl", device, url.href]);
    if (publicTest) break;
    await Promise.race([opened, Bun.sleep(10000 * attempt)]);
  }
  if (!publicTest && !visits) throw Error("Safari did not reach the SJTU Minhang preview");
  await test("CampusUITests");
  if (!publicTest && walks < 2) throw Error("Safari must reload the campus after moving.");
});
