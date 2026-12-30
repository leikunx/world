// Bun only. No install or network traffic unless --install finds a missing app.
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmdirSync,
  rmSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const app = "ego lite.app";
const help = "https://lite.ego.app/";
const cdn = "https://cdn.ego.app/setup";
const setup = "Open ego lite, finish setup, then restart Codex and the terminal.";
const macRequirement =
  'anchor apple generic and identifier "com.citrolabs.ego.lite" and certificate leaf[subject.OU] = "JGQLC6YQYJ"';

function run(cmd: string[], timeout = 120_000): string {
  const result = Bun.spawnSync(cmd, { stdin: "ignore", stdout: "pipe", stderr: "pipe", timeout });
  if (!result.success) {
    const detail = result.stderr.toString().trim().split(/\r?\n/)[0]?.slice(0, 180);
    throw Error(detail || `${cmd[0]} failed (${result.signalCode ?? result.exitCode})`);
  }
  return result.stdout.toString().trim();
}

async function download(url: string, file: string) {
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(600_000) });
  if (response.status !== 200) throw Error(`ego lite download returned HTTP ${response.status}`);
  const bytes = await Bun.write(file, response);
  const length = response.headers.get("content-length");
  if (!bytes || (length && Number(length) !== bytes)) throw Error("Incomplete ego lite download.");
}

export const local = {
  platform: process.platform,
  arch: process.arch,
  home: homedir(),
  temp: tmpdir(),
  systemApps: "/Applications",
  which: () => Bun.which("ego-browser"),
  run,
  download,
};
type Host = typeof local;

function windows(host: Host, installer?: string) {
  const powershell = join(
    process.env.SystemRoot || "C:\\Windows",
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
  const file = join(import.meta.dir, "ego-windows.ps1");
  return host.run(
    [
      powershell,
      "-NoProfile",
      "-NonInteractive",
      "-File",
      file,
      ...(installer ? ["-Installer", installer] : []),
    ],
    installer ? 900_000 : 15_000,
  );
}

// The official Windows installer supports x64 and Arm64 via x64 emulation.
export function packageUrl({ platform, arch }: Host) {
  if (arch !== "arm64" && arch !== "x64") throw Error(`Unsupported processor: ${arch}`);
  if (platform === "win32") return `${cdn}/windows/x64/egoliteSetup.exe`;
  if (platform === "darwin") return `${cdn}/macos/${arch}/egolite-fHoqgZ74bOEM.dmg`;
  throw Error("Automatic installation supports macOS and Windows only.");
}

function present(path: string) {
  return !!lstatSync(path, { throwIfNoEntry: false });
}

function macInstalled(host: Host) {
  return [host.systemApps, join(host.home, "Applications")].some((dir) => present(join(dir, app)));
}

function stageMac(host: Host, image: string, staged: string) {
  // Never recursively delete a mount point, even when the volume is busy.
  const mount = mkdtempSync(join(host.temp, "world-ego-volume-"));
  let attached = false;
  try {
    host.run([
      "/usr/bin/hdiutil",
      "attach",
      image,
      "-readonly",
      "-nobrowse",
      "-noautoopen",
      "-quiet",
      "-mountpoint",
      mount,
    ]);
    attached = true;
    const source = join(mount, app);
    if (!lstatSync(source).isDirectory()) throw Error("Invalid ego lite disk image.");
    host.run(["/usr/bin/ditto", source, staged]);
  } finally {
    if (attached) host.run(["/usr/bin/hdiutil", "detach", mount, "-quiet"]);
    if (existsSync(mount)) rmdirSync(mount);
  }
}

function installMac(host: Host, image: string) {
  const apps = join(host.home, "Applications");
  mkdirSync(apps, { recursive: true });
  const stage = mkdtempSync(join(apps, ".ego-lite-"));
  const staged = join(stage, app);
  const target = join(apps, app);
  try {
    stageMac(host, image, staged);
    host.run(["/usr/bin/codesign", "--verify", "--deep", staged]);
    host.run(["/usr/bin/codesign", "--verify", "-R=" + macRequirement, staged]);
    host.run(["/usr/sbin/spctl", "--assess", "--type", "execute", staged]);
    if (macInstalled(host)) throw Error("Another installation was found. It was left unchanged.");
    renameSync(staged, target);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
  host.run(["/usr/bin/open", target]);
}

type Result = { code: number; message: string };
const needsSetup = (message: string): Result => ({ code: 2, message: "SETUP " + message });

export async function checkEgo(install = false, host = local): Promise<Result> {
  const cli = host.which();
  if (cli) {
    // Keep the long guide out of check output. Browser work reads it normally.
    const guide = host.run([cli, "skill"], 12_000);
    const version = guide.match(/\[ego-browser:skill\] end of guide (v[\d.]+)/)?.[1];
    if (!version) throw Error("Unexpected ego-browser output. Check the installed version.");
    if (!existsSync(join(host.home, ".agents", "skills", "ego-browser", "SKILL.md"))) {
      return needsSetup(setup);
    }
    return { code: 0, message: `OK ego-browser ${version}` };
  }
  const url = packageUrl(host);
  if (host.platform === "darwin") {
    if (existsSync(join(host.home, ".local", "bin", "ego-browser"))) {
      return needsSetup("Add ~/.local/bin to PATH, then restart the terminal.");
    }
    if (macInstalled(host)) return needsSetup(setup);
  } else {
    const status = windows(host);
    if (status === "installed") return needsSetup(setup);
    if (status !== "missing") throw Error("Could not determine ego lite installation status.");
  }

  if (!install) return { code: 1, message: "MISSING ego lite. Run bun run ego:ensure to install." };
  const dir = mkdtempSync(join(host.temp, "world-ego-"));
  const file = join(dir, host.platform === "darwin" ? "ego.dmg" : "egoliteSetup.exe");
  try {
    await host.download(url, file);
    if (host.platform === "darwin") {
      installMac(host, file);
    } else {
      console.error(
        "Windows may prompt for approval. Check the CITRO LABS PTE. LIMITED publisher.",
      );
      if (windows(host, file) !== "installed") throw Error("Installation could not be confirmed.");
    }
  } finally {
    // Windows can hold the installer open briefly after the process exits.
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  return needsSetup("ego lite installed. " + setup);
}

if (import.meta.main) {
  try {
    const { values } = parseArgs({ options: { install: { type: "boolean" } } });
    const result = await checkEgo(values.install);
    console.log(result.message);
    process.exitCode = result.code;
  } catch (error) {
    console.error(`ERROR ${(error as Error).message.split("\n")[0]} See ${help}`);
    process.exitCode = 1;
  }
}
