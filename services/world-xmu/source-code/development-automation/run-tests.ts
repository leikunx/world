import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const service = resolve(import.meta.dir, "../..");
const args = process.argv.slice(2);
let targets = ["source-code", ...args];
if (args[0] === "--changed") {
  const { values } = parseArgs({
    args: args.slice(1),
    options: { base: { type: "string", default: "HEAD" }, list: { type: "boolean" } },
  });
  const { changedTests } = await import("./changed-tests");
  const plan = changedTests(service, values.base);
  console.log(plan.reason);
  if (values.list) {
    for (const file of plan.tests) console.log(file);
    process.exit(0);
  }
  if (!plan.tests.length) process.exit(0);
  targets = plan.full ? ["source-code"] : plan.tests.map((file) => "./" + file);
}

const cache = join(service, "node_modules/.cache");
const timings = join(cache, "world-xmu-tests.json");
if (!existsSync(timings)) {
  // Start full campus and bus simulations early on a clean checkout. Bun replaces
  // these rough millisecond estimates with real times. They never filter tests.
  const files: Record<string, number> = {};
  for (const file of new Bun.Glob("source-code/**/*.test.{ts,tsx,js,jsx,mjs}").scanSync({
    cwd: service,
  })) {
    const source = readFileSync(join(service, file), "utf8");
    files[file] = /worldSections\(|new Fleet\(/.test(source) ? 2000 : 50;
  }
  mkdirSync(cache, { recursive: true });
  writeFileSync(timings, JSON.stringify({ version: 1, files }));
}
const workers = Math.min(8, availableParallelism());
const directory = mkdtempSync(join(tmpdir(), "world-xmu-test-"));
try {
  const child = Bun.spawnSync(
    [
      process.execPath,
      "test",
      "--no-orphans",
      "--parallel=" + workers,
      "--no-isolate",
      "--timings=" + timings,
      "--update-timings",
      ...targets,
    ],
    {
      cwd: service,
      env: { ...process.env, WORLD_XMU_DATA_DIRECTORY: directory },
      stdio: ["inherit", "inherit", "inherit"],
    },
  );
  if (!child.success) process.exitCode = child.exitCode || 1;
} finally {
  rmSync(directory, { recursive: true, force: true });
}
