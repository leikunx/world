import { expect, test } from "bun:test";

const readTrace = `
  import assert from "node:assert/strict";
  import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
  import { tmpdir } from "node:os";
  import { join } from "node:path";
  import { gzipSync } from "node:zlib";
  import { gatherWalking } from "./evaluate.mjs";
  import { judge } from "./replay.mjs";
  import { frozenRoutes } from "./routes.mjs";

  const [edition, ground] = process.argv.slice(1);
  const route = frozenRoutes.find((r) => r.编号 === "R01");
  const [x, z] = route.终点;
  const [height, rise] = route.标高与楼层偏移米.at(-1);
  const base = height - rise;
  const raw = {
    samples: [[0, x, z, 0, 1, rise, base, "walk", "", ""]],
    errors: [],
    visible: true,
    ms: 0,
    resume: {
      url: "/?view=first&prefetch=0" + ground,
      type: "reload",
      mode: "walk",
      position: [x, z, 0],
      level: 1,
      rise,
      surface: base,
    },
  };

  const { id, pass, space, restored, stations, frames, physics } = judge(route, false, raw);
  assert.equal(restored, true);
  assert.deepEqual(physics.checkpoints.at(-1).slice(0, 2), [38, -53.9]);
  const dir = mkdtempSync(join(tmpdir(), "mingde-md-real-1-"));
  try {
    const build = "test-client";
    const results = [{ id, pass, space, restored, stations, frames }];
    writeFileSync(join(dir, "replay.json"), JSON.stringify({ edition, build, results, failures: [] }));
    writeFileSync(join(dir, "R01-out.json.gz"), gzipSync(JSON.stringify(raw)));
    assert.equal(gatherWalking(dir, build).runs.get(id).restored, true);
    assert.throws(() => gatherWalking(dir, "wrong-client"), /different build/);
    raw.resume.url = "/?view=first&prefetch=0" + (ground ? "" : "&ground=8");
    assert.equal(judge(route, false, raw).restored, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
`;

test.each([
  ["MD-REAL-1 originals", "md-real-1.mjs", "photo", ""],
  ["current ground 8 comparison", "ground8.mjs", "ground8", "&ground=8"],
])("%s use their own metadata and saved reload URL", (_name, preload, edition, ground) => {
  const run = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      "--preload",
      "./" + preload,
      "-e",
      readTrace,
      edition,
      ground,
    ],
    { cwd: import.meta.dir, env: { ...process.env, MINGDE_READ_MD_REAL_1: "" } },
  );
  expect(run.exitCode, run.stderr.toString()).toBe(0);
});
