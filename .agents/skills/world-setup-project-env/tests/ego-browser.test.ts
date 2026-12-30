import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { checkEgo, local, packageUrl } from "../scripts/ego-browser";

let root: string;
let host: typeof local;
let commands: string[][];
let downloads: string[];
const app = "ego lite.app";

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "World ego 测试 "));
  commands = [];
  downloads = [];
  host = {
    ...local,
    home: join(root, "user"),
    temp: join(root, "tmp"),
    systemApps: join(root, "system"),
    platform: "darwin",
    arch: "arm64",
    which: () => null,
    run(args) {
      commands.push(args);
      if (args[1] === "attach") mkdirSync(join(args.at(-1)!, app));
      if (args[1] === "detach") rmSync(join(args[2], app), { recursive: true });
      if (args[0].endsWith("/ditto")) mkdirSync(args[2]);
      if (args[0].endsWith("powershell.exe"))
        return args.includes("-Installer") ? "installed" : "missing";
      return "";
    },
    async download(url, file) {
      downloads.push(url);
      writeFileSync(file, "fixture");
    },
  };
  mkdirSync(host.temp);
  mkdirSync(host.home);
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test("healthy CLI and user skill give one line without installing or opening a browser", async () => {
  const folder = join(host.home, ".agents", "skills", "ego-browser");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "SKILL.md"), "fixture");
  const exe = join(root, "ego-browser");
  host.which = () => exe;
  host.run = (args) => {
    commands.push(args);
    return "long guide\n[ego-browser:skill] end of guide v2.3.1\n";
  };
  for (const install of [false, true]) {
    expect(await checkEgo(install, host)).toEqual({ code: 0, message: "OK ego-browser v2.3.1" });
  }
  expect(commands).toEqual([
    [exe, "skill"],
    [exe, "skill"],
  ]);
  expect(downloads).toEqual([]);
});

test("missing skill or incompatible CLI never causes a reinstall", async () => {
  host.which = () => "ego-browser";
  host.run = () => "[ego-browser:skill] end of guide v2.3.1";
  expect((await checkEgo(true, host)).code).toBe(2);
  host.run = () => "unknown option";
  await expect(checkEgo(true, host)).rejects.toThrow("Unexpected ego-browser");
  expect(downloads).toEqual([]);
});

test("a missing PATH entry or an existing Mac app requires setup, never a new copy", async () => {
  mkdirSync(join(host.systemApps, app), { recursive: true });
  expect((await checkEgo(true, host)).code).toBe(2);
  mkdirSync(join(host.home, ".local", "bin"), { recursive: true });
  writeFileSync(join(host.home, ".local", "bin", "ego-browser"), "fixture");
  expect((await checkEgo(true, host)).message).toContain("PATH");
  expect(downloads).toEqual([]);
  expect(commands).toEqual([]);
});

test("checks never install on either platform, and unsupported machines fail closed", async () => {
  for (const platform of ["darwin", "win32"] as const) {
    expect((await checkEgo(false, { ...host, platform })).message).toStartWith("MISSING");
  }
  await expect(checkEgo(true, { ...host, platform: "linux" })).rejects.toThrow("macOS and Windows");
  await expect(checkEgo(true, { ...host, arch: "ia32" })).rejects.toThrow("processor");
  expect(downloads).toEqual([]);
  expect(readdirSync(host.temp)).toEqual([]);
});

for (const arch of ["x64", "arm64"] as const) {
  test(`macOS ${arch}: mount read-only, verify before launch and never install twice`, async () => {
    host.arch = arch;
    const first = await checkEgo(true, host);
    expect(first.code).toBe(2);
    expect(first.message).toContain("installed");
    expect(commands[0]).toContain("-readonly");
    expect(commands[0]).toContain("-noautoopen");
    expect(commands.map((args) => args[0].split("/").at(-1))).toEqual([
      "hdiutil",
      "ditto",
      "hdiutil",
      "codesign",
      "codesign",
      "spctl",
      "open",
    ]);
    expect(commands[4].join(" ")).toContain("JGQLC6YQYJ");
    expect(commands[4].join(" ")).toContain("com.citrolabs.ego.lite");
    expect(commands.at(-1)?.[1]).toBe(join(host.home, "Applications", app));
    expect((await checkEgo(true, host)).code).toBe(2);
    expect(downloads).toEqual([packageUrl(host)]);
    expect(downloads[0]).toStartWith(`https://cdn.ego.app/setup/macos/${arch}/`);
    expect(readdirSync(host.temp)).toEqual([]);
  });

  test(`Windows ${arch}: use a verified installer via PowerShell and keep execution policy`, async () => {
    Object.assign(host, { arch, platform: "win32" });
    expect((await checkEgo(true, host)).code).toBe(2);
    expect(downloads).toEqual(["https://cdn.ego.app/setup/windows/x64/egoliteSetup.exe"]);
    expect(commands).toHaveLength(2);
    expect(commands[1]).toEqual([
      ...commands[0],
      "-Installer",
      expect.stringContaining("egoliteSetup.exe"),
    ]);
    expect(commands[0]).toContain("-File");
    expect(commands[0]).not.toContain("-ExecutionPolicy");
    expect(commands[0].at(-1)).toEndWith("ego-windows.ps1");
    expect(readdirSync(host.temp)).toEqual([]);
  });
}

for (const failed of ["ditto", "codesign", "spctl"]) {
  test(`macOS ${failed} failure leaves no app or downloaded installer`, async () => {
    const run = host.run;
    host.run = (args) => {
      if (args[0].endsWith("/" + failed)) throw Error(failed);
      return run(args);
    };
    await expect(checkEgo(true, host)).rejects.toThrow(failed);
    expect(commands.some((args) => args[1] === "detach")).toBe(true);
    expect(commands.some((args) => args[0].endsWith("/open"))).toBe(false);
    expect(readdirSync(join(host.home, "Applications"))).toEqual([]);
    expect(readdirSync(host.temp)).toEqual([]);
  });
}

test("a concurrent Mac installation is left untouched", async () => {
  const run = host.run;
  const target = join(host.home, "Applications", app);
  host.run = (args) => {
    if (args[0].endsWith("/spctl")) {
      mkdirSync(target);
      writeFileSync(join(target, "preserved"), "");
    }
    return run(args);
  };
  await expect(checkEgo(true, host)).rejects.toThrow("Another installation");
  expect(existsSync(join(target, "preserved"))).toBe(true);
});

test("existing or unrecognized Windows installation state does not trigger downloads", async () => {
  host.platform = "win32";
  host.run = () => "installed";
  expect((await checkEgo(true, host)).code).toBe(2);
  host.run = () => "unexpected";
  await expect(checkEgo(true, host)).rejects.toThrow("installation status");
  expect(downloads).toEqual([]);
});

test("network failure stops before mounting or launching and removes partial data", async () => {
  host.download = async (_url, file) => {
    writeFileSync(file, "partial");
    throw Error("offline");
  };
  await expect(checkEgo(true, host)).rejects.toThrow("offline");
  expect(readdirSync(host.temp)).toEqual([]);
  expect(commands).toEqual([]);
});

const powershell = Bun.which("powershell.exe") ?? Bun.which("pwsh");
test.if(!!powershell)(
  "Windows helper rejects invalid publishers and checks the installation result",
  () => {
    const file = join(import.meta.dir, "ego-windows.test.ps1");
    const result = Bun.spawnSync([powershell!, "-NoProfile", "-NonInteractive", "-File", file]);
    expect(result.stderr.toString()).toBe("");
    expect(result.exitCode).toBe(0);
    expect(result.stdout.toString().trim()).toBe("OK Windows installer logic");
  },
  15000,
);
