// Run with Bun. Never install packages, run project scripts or load a user's scene.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";

// In older checkouts .agents/skills links to services/world-xmu/.agents/skills.
const owner = resolve(import.meta.dir, "../../../..");
const parent = resolve(owner, "../..");
const root =
  basename(dirname(owner)) === "services" &&
  existsSync(join(parent, "nginx-routing/production.json"))
    ? parent
    : owner;
const usage = `bun .agents/skills/world-setup-project-env/scripts/check.ts [world-<slug>] [--blender]
bun .agents/skills/world-setup-project-env/scripts/check.ts --all
With no arguments, check Bun only. --all checks JS dependencies in the build inventory.
--blender runs a temporary BLEND and GLB round trip. Set BLENDER to select an executable.`;
const json = (file: string) => JSON.parse(readFileSync(file, "utf8"));
type Lock = {
  workspaces: Record<string, { name: string; dependencies?: object; devDependencies?: object }>;
  packages: Record<string, [string, ...unknown[]]>;
};

function checkBun(pin?: string) {
  if (!pin) throw Error("Missing packageManager in the root package.json.");
  if (pin !== "bun@" + Bun.version)
    throw Error(
      `Expected ${pin} from package.json, got bun@${Bun.version} (${process.execPath}). Check PATH.`,
    );
}

function checkLibrary(dir: string, name: string, spec: string) {
  const source = join(root, "services-libraries", name.slice("@libraries/".length));
  if (!spec.startsWith("file:") || resolve(dir, spec.slice(5)) !== source)
    throw Error(`${name} should point to ${source} via file:`);
  const pkg = json(join(source, "package.json"));
  if (pkg.name !== name) throw Error(`Expected ${name} at ${source}`);
  // Bun can link individual files. An old install can lack a newly added entry point.
  const entries =
    typeof pkg.exports === "string" ? [pkg.exports] : Object.values(pkg.exports ?? {});
  const files = ["package.json", ...entries];
  for (const file of files) {
    if (typeof file !== "string" || file.includes("*")) continue;
    const installed = join(dir, "node_modules", name, file);
    if (!existsSync(installed) || !readFileSync(join(source, file)).equals(readFileSync(installed)))
      throw Error(`Missing or stale ${name}/${file}`);
  }
}

function checkService(name: string) {
  if (!/^world-[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) throw Error(usage);
  const dir = join(root, "services", name);
  if (!existsSync(join(dir, "package.json")))
    throw Error(
      `Missing services/${name}/package.json. Before creating the package, run without a service name.`,
    );
  const pkg = json(join(dir, "package.json"));
  if (pkg.name !== name) throw Error(`services/${name}/package.json names ${pkg.name}`);
  if (pkg.packageManager) checkBun(pkg.packageManager);
  else console.warn(`WARN ${name} has no packageManager. Using root bun@${Bun.version}.`);
  const deps: Record<string, string> = { ...pkg.dependencies, ...pkg.devDependencies };
  const file = join(dir, "bun.lock");
  if (!existsSync(file)) {
    if (!Object.keys(deps).length)
      throw Error(
        "No dependencies declared. Bun deletes empty lockfiles. Run the root check until the first dependency is added.",
      );
    throw Error("Missing bun.lock. Restore it, or run bun install inside a new service.");
  }
  const lock = Bun.JSONC.parse(readFileSync(file, "utf8")) as Lock;
  const workspace = lock.workspaces?.[""];
  if (workspace?.name !== name) throw Error("Check bun.lock workspace name and format.");
  for (const key of ["dependencies", "devDependencies"] as const) {
    if (!isDeepStrictEqual(pkg[key] ?? {}, workspace[key] ?? {}))
      throw Error(
        `package.json and bun.lock disagree on ${key}. Review the change before installing.`,
      );
  }
  const install = `bun install --cwd services/${name} --frozen-lockfile`;
  if (!existsSync(join(dir, "node_modules")) && Object.keys(deps).length)
    throw Error(`Missing node_modules. Run ${install}`);
  const problems: string[] = [];
  for (const [dep, spec] of Object.entries(deps)) {
    try {
      if (dep.startsWith("@libraries/")) checkLibrary(dir, dep, spec);
      const installed = json(join(dir, "node_modules", dep, "package.json"));
      const version = spec.startsWith("file:") ? spec : installed.version;
      if (installed.name !== dep || lock.packages?.[dep]?.[0] !== dep + "@" + version)
        throw Error(`Check installed ${dep}@${installed.version} against bun.lock`);
    } catch (error) {
      problems.push((error as Error).message);
    }
  }
  if (problems.length) throw Error(problems.join("\n") + `\nCheck sources, then run ${install}`);
  console.log(`OK ${name} · ${Object.keys(deps).length} direct dependencies`);
}

function checkBlender(service?: string) {
  const manifest = service && join(root, "services", service, "models/manifest.json");
  const expected = manifest && existsSync(manifest) ? json(manifest).blender : undefined;
  const version = expected?.split(" ")[0] ?? "4.5.18";
  const candidates = [
    ...[join(homedir(), "Applications"), "/Applications"].flatMap((dir) =>
      [`Blender-${version}.app`, "Blender.app"].map((app) =>
        join(dir, app, "Contents/MacOS/Blender"),
      ),
    ),
    "blender",
  ];
  const blender = process.env.BLENDER
    ? Bun.which(process.env.BLENDER)
    : candidates.map((path) => Bun.which(path)).find(Boolean);
  if (!blender) throw Error("Set BLENDER to the Blender executable. See references/modeling.md.");
  console.log("BLENDER=" + blender);
  const result = Bun.spawnSync(
    [
      blender,
      "--background",
      "--factory-startup",
      "--disable-autoexec",
      "--python-exit-code",
      "1",
      "--python",
      join(import.meta.dir, "blender_smoke.py"),
      "--",
      expected ?? "",
    ],
    { timeout: 90000 },
  );
  const output = result.stdout.toString();
  const success = output.split(/\r?\n/).find((line) => line.startsWith("WORLD_BLENDER_OK "));
  if (result.exitCode !== 0 || !success)
    throw Error("Blender check failed.\n" + output + result.stderr.toString());
  console.log(success);
}

function main() {
  const { positionals, values } = parseArgs({
    args: Bun.argv.slice(2),
    allowPositionals: true,
    options: { all: { type: "boolean" }, blender: { type: "boolean" }, help: { type: "boolean" } },
  });
  if (values.help) return console.log(usage);
  if (positionals.length > 1 || (values.all && (positionals.length || values.blender)))
    throw Error(usage);
  checkBun(json(join(root, "package.json")).packageManager);
  console.log(`OK Bun ${Bun.version} · ${root}`);
  const names = values.all
    ? Object.keys(json(join(root, "nginx-routing/production.json")).services)
    : positionals;
  if (values.all && !names.length) throw Error("No services in nginx-routing/production.json");
  for (const name of names) {
    try {
      checkService(name);
    } catch (error) {
      console.error(`FAIL ${name} · ${(error as Error).message}`);
      process.exitCode = 1;
    }
  }
  if (values.blender && !process.exitCode) checkBlender(positionals[0]);
}

try {
  main();
} catch (error) {
  console.error("FAIL", (error as Error).message);
  process.exitCode = 1;
}
