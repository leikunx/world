import { afterEach, beforeEach, expect, test } from "bun:test";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

let root: string;
let probe: string;
const service = "world-sample";
const dir = "services/" + service;
const manager = "bun@" + Bun.version;
const pkg = { name: service, packageManager: manager, devDependencies: { tool: "2.0.0" } };

function write(path: string, contents: object | string) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof contents === "string" ? contents : JSON.stringify(contents));
}

function run(...args: string[]) {
  const result = Bun.spawnSync([process.execPath, probe, ...args], {
    cwd: root,
    env: { ...process.env, BLENDER: join(root, "no such Blender") },
  });
  return { code: result.exitCode, out: result.stdout.toString(), err: result.stderr.toString() };
}

beforeEach(() => {
  // Avoid mixing Windows short and long user paths in Bun file: lock entries.
  root = mkdtempSync(join(realpathSync.native(tmpdir()), "world setup "));
  probe = join(root, ".agents/skills/world-setup-project-env/scripts/check.ts");
  mkdirSync(dirname(probe), { recursive: true });
  copyFileSync(join(import.meta.dir, "../scripts/check.ts"), probe);
  write("package.json", { packageManager: manager });
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

function fixture() {
  write(dir + "/package.json", pkg);
  write(dir + "/bun.lock", { workspaces: { "": pkg }, packages: { tool: ["tool@2.0.0"] } });
  write(dir + "/node_modules/tool/package.json", { name: "tool", version: "2.0.0" });
}

test("root-only setup needs no service, registration, installed packages or Blender", () => {
  expect(run().code).toBe(0);
  const missing = run("--blender");
  expect(missing.err).toContain("BLENDER");
  expect(missing.code).not.toBe(0);
  expect(existsSync(join(root, "services"))).toBe(false);
  expect(existsSync(join(root, "bun.lock"))).toBe(false);
  expect(existsSync(join(root, "node_modules"))).toBe(false);
});

test.if(!!process.env.BLENDER)(
  "round-trips a model and rejects an incompatible manifest",
  () => {
    fixture();
    const script = "blender_smoke.py";
    copyFileSync(join(import.meta.dir, "../scripts", script), join(dirname(probe), script));
    const check = () =>
      Bun.spawnSync([process.execPath, probe, service, "--blender"], { cwd: root });
    const result = check();
    expect(result.exitCode).toBe(0);
    expect(result.stdout.toString()).toContain("WORLD_BLENDER_OK");
    write(dir + "/models/manifest.json", { blender: "0.0.0" });
    const mismatch = check();
    expect(mismatch.exitCode).not.toBe(0);
    expect(mismatch.stderr.toString()).toContain("Manifest requires Blender 0.0.0");
  },
  190000,
);

test("rejects a mismatched Bun pin at either level", () => {
  fixture();
  write(dir + "/package.json", { ...pkg, packageManager: "bun@0.0.1" });
  expect(run(service).err).toContain("bun@0.0.1");
  write("package.json", { packageManager: "bun@0.0.2" });
  expect(run().code).not.toBe(0);
  expect(run().err).toContain("bun@0.0.2");
});

test("an empty scaffold receives a different remedy than an existing service missing its lock", () => {
  write(dir + "/package.json", { name: service });
  const result = run(service);
  expect(result.code).not.toBe(0);
  expect(result.err).toContain("packageManager");
  expect(result.err).toContain("empty lockfiles");
  expect(result.err).not.toContain("bun install");
});

test("a service-backed skills symlink still checks dependencies from the World root", () => {
  fixture();
  write("nginx-routing/production.json", { services: { [service]: {} } });
  const local = join(root, "services/world-xmu/.agents");
  mkdirSync(local, { recursive: true });
  renameSync(join(root, ".agents/skills"), join(local, "skills"));
  symlinkSync(join(local, "skills"), join(root, ".agents/skills"), "junction");
  expect(run(service).code).toBe(0);
  expect(run("--all").code).toBe(0);
});

test("do not accept a path, an uninstalled service, a missing lock or manifest drift", () => {
  expect(run("../world-sample").code).not.toBe(0);
  expect(run(service).code).not.toBe(0);
  write(dir + "/package.json", pkg);
  expect(run(service).err).toContain("bun.lock");
  expect(existsSync(join(root, dir, "bun.lock"))).toBe(false);
  fixture();
  write(dir + "/package.json", { ...pkg, devDependencies: { tool: "3.0.0" } });
  expect(run(service).err).toContain("devDependencies");
});

test("detects wrong versions and ignores an ancestor's copy of a missing dependency", () => {
  fixture();
  expect(run(service).code).toBe(0);
  write(dir + "/node_modules/tool/package.json", { name: "tool", version: "1.0.0" });
  expect(run(service).err).toContain("tool@1.0.0");
  rmSync(join(root, dir, "node_modules"), { recursive: true });
  write("node_modules/tool/package.json", { name: "tool", version: "2.0.0" });
  expect(run(service).err).toContain("--frozen-lockfile");
  expect(existsSync(join(root, dir, "node_modules"))).toBe(false);
});

test("checks every registered service and returns a failure even when the last one passes", () => {
  fixture();
  write("nginx-routing/production.json", { services: { "world-missing": {}, [service]: {} } });
  const result = run("--all");
  expect(result.code).not.toBe(0);
  expect(result.err).toContain("world-missing");
  expect(result.out).toContain(service);
  expect(run("--all", service).code).not.toBe(0);
});

test("a real service-local Bun install can be checked twice and missing library exports fail", () => {
  const library = "@libraries/sample";
  const source = "services-libraries/sample";
  write(source + "/package.json", {
    name: library,
    version: "1.0.0",
    exports: { ".": "./main.ts" },
  });
  write(source + "/main.ts", "export const value = 1;");
  write(dir + "/package.json", {
    name: service,
    packageManager: manager,
    dependencies: { [library]: "file:../../" + source },
  });
  const install = (...args: string[]) =>
    Bun.spawnSync([process.execPath, "install", ...args], {
      cwd: join(root, dir),
    }).exitCode;
  expect(install()).toBe(0);
  const lock = join(root, dir, "bun.lock");
  const original = readFileSync(lock);
  expect(install("--frozen-lockfile")).toBe(0);
  expect(run(service).code).toBe(0);
  expect(run(service).code).toBe(0);
  expect(readFileSync(lock)).toEqual(original);
  expect(existsSync(join(root, "bun.lock"))).toBe(false);
  rmSync(join(root, dir, "node_modules", library, "main.ts"));
  expect(run(service).err).toContain(library);
  expect(run(service).code).not.toBe(0);
});
