import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { changedTests, testFiles } from "./changed-tests";

const service = resolve(import.meta.dir, "../..");
const args = process.argv.slice(2);
const changed = args[0] === "--changed";
let selected: string[] | undefined;
if (changed) {
  const { values } = parseArgs({
    args: args.slice(1),
    options: { base: { type: "string", default: "HEAD" }, list: { type: "boolean" } },
  });
  const plan = changedTests(service, values.base);
  console.log(plan.reason);
  if (values.list) {
    for (const file of plan.tests) console.log(file);
    process.exit(0);
  }
  if (!plan.tests.length) process.exit(0);
  if (!plan.full) selected = plan.tests;
}

// Shared workstations may run other builds and browsers at the same time.
// Budget test processes without changing coverage or per-test deadlines.
const budget = process.env.WORLD_XMU_TEST_WORKERS ?? "8";
if (!/^[1-8]$/.test(budget)) throw Error("WORLD_XMU_TEST_WORKERS must be an integer from 1 to 8");
const workers = Math.min(Number(budget), availableParallelism());
const cache = join(service, "node_modules/.cache");
mkdirSync(cache, { recursive: true });

type Batch = { name: string; workers: number; targets: string[] };

function batches(): Batch[] {
  // A partial run uses its entire worker budget for the affected files.
  if (selected)
    return [
      {
        name: "tests",
        workers: Math.min(workers, selected.length),
        targets: selected.map((file) => "./" + file),
      },
    ];
  const flags = changed ? [] : args;
  if (flags.length || workers < 4)
    return [{ name: "tests", workers, targets: ["source-code", ...flags] }];

  // Workers keep separate module registries. Concentrate the large campus
  // fixture in three of eight workers and send each file to exactly one group.
  const subprocess: Record<string, number> = {};
  const campus: Record<string, number> = {};
  const other: Record<string, number> = {};
  for (const file of testFiles(service)) {
    const source = readFileSync(join(service, file), "utf8");
    const group = source.includes("node:child_process")
      ? subprocess
      : source.includes("./campus-fixture")
        ? campus
        : other;
    // Bun replaces the initial estimates with measured durations after each run.
    group[file] = /prepareImages\(|Bun\.sleep\(/.test(source)
      ? 1000
      : /new GLTFLoader\(|new Crowd\(/.test(source)
        ? 500
        : /new Campus\(|\.tick\(|staticRays\(/.test(source)
          ? 200
          : 50;
  }
  const sceneWorkers = Math.round((workers * 3) / 8);
  const groups: Batch[] = [];
  for (const [name, count, files] of [
    ["subprocess", 1, subprocess],
    ["campus", sceneWorkers, campus],
    ["other", workers - sceneWorkers, other],
  ] as const) {
    const targets = Object.keys(files).map((file) => "./" + file);
    if (!targets.length) continue;
    const path = timings(name);
    if (!existsSync(path)) writeFileSync(path, JSON.stringify({ version: 1, files }));
    groups.push({ name, workers: Math.min(count, targets.length), targets });
  }
  return groups;
}

function timings(name: string) {
  return join(cache, "world-xmu-" + name + ".json");
}

const groups = batches();
const directory = mkdtempSync(join(tmpdir(), "world-xmu-test-"));
async function run({ name, workers, targets }: Batch) {
  const data = join(directory, name);
  mkdirSync(data);
  const child = Bun.spawn(
    [
      process.execPath,
      "test",
      "--no-orphans",
      "--parallel=" + workers,
      "--no-isolate",
      "--parallel-delay=0",
      "--timings=" + timings(name),
      "--update-timings",
      ...targets,
    ],
    {
      cwd: service,
      env: { ...process.env, WORLD_XMU_DATA_DIRECTORY: data },
      stdio: ["inherit", "inherit", "inherit"],
    },
  );
  return child.exited;
}
try {
  // Git fixtures create real repositories. Finish their short-lived processes
  // before the scene workers start competing for CPU and filesystem access.
  if (groups[0]?.name === "subprocess") {
    const status = await run(groups[0]);
    groups.shift();
    if (status) process.exitCode = status;
  }
  const results = await Promise.allSettled(groups.map(run));
  for (const result of results) {
    if (result.status === "rejected") throw result.reason;
    if (result.value !== 0) process.exitCode = result.value || 1;
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}
