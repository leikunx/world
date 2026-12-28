// Final evidence join. Every registered check starts unverified. A client
// run has to supply raw telemetry for each direction, not just a pass flag.
// Human readings must cite a saved capture and observations on this build.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, resolve, relative, isAbsolute } from "node:path";
import { gunzipSync } from "node:zlib";
import {
  readContract,
  readProjections,
  reviewDirectory,
} from "../../../sculta/tests/compare-dataset.mjs";
import { clientDigest, digest } from "./client-digest.mjs";
import { routes } from "./routes.mjs";
import { judge, replayEdition as layout, replayExperiment } from "./replay.mjs";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const output = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
const composite = (r) => r.地点 + "-" + r.编号;
export function readForm(file, client) {
  const form = read(file);
  assert.equal(form.edition, layout, "Wrong observation edition");
  assert.equal(form.build, client, "Observation form was made for a different build");
  return form.rows;
}
const uniqueMap = (rows, id) => {
  const map = new Map(rows.map((r) => [id(r), r]));
  assert.equal(map.size, rows.length, "Duplicate result");
  return map;
};
function register(c) {
  return [
    ...c.places.flatMap((p) =>
      p.real.map((a) => ({ id: p.id + "-" + a.编号, requirement: a.预期 })),
    ),
    ...c.exercises.map((s) => ({ id: s.编号, requirement: s.动作 })),
  ].map((item) => ({ ...item, status: "未验证", observed: "", files: [] }));
}
export function humanRecords(observations, c, folder) {
  const list = uniqueMap(observations, (r) => r.id);
  const expected = register(c);
  assert.equal(expected.length, list.size, "Incomplete review form");
  for (const spec of expected) {
    const r = list.get(spec.id);
    assert.equal(r?.requirement, spec.requirement, spec.id);
    assert(["未验证", "通过", "失败"].includes(r.status), spec.id);
    if (r.status === "未验证") continue;
    assert(
      typeof r.observed === "string" &&
        r.observed.trim() &&
        Array.isArray(r.files) &&
        r.files.length,
      spec.id + " missing observations",
    );
    r.digests = r.files.map((file) => {
      const path = resolve(folder, file),
        rel = relative(folder, path);
      assert(
        rel && !rel.startsWith("..") && !isAbsolute(rel) && /\.(webp|jpg|png|json)$/.test(rel),
        file,
      );
      assert(statSync(path).isFile() && statSync(path).size > 64, file);
      return digest(readFileSync(path));
    });
  }
  return list;
}
export function gatherWalking(liveDir, client) {
  const logged = read(join(liveDir, "replay.json"));
  assert.equal(logged.edition, layout, "Wrong campus edition");
  assert.equal(logged.experiment, replayExperiment, "Wrong route experiment");
  assert.equal(logged.build, client, "Route test was run on a different build");
  const report = uniqueMap(logged.results, (x) => x.id);
  const runs = new Map();
  for (const r of routes)
    for (const reverse of [false, true]) {
      const file = r.编号 + (reverse ? "-back" : "-out") + ".json.gz";
      const name = join(liveDir, file);
      if (!existsSync(name)) continue;
      const bytes = readFileSync(name);
      const result = judge(r, reverse, JSON.parse(gunzipSync(bytes)));
      const { id, pass, space, stations, frames } = result;
      const record = report.get(id);
      if (record) {
        assert.equal(record.pass, pass, id);
        assert.equal(record.space, space, id);
        if (record.restored !== undefined) assert.equal(record.restored, result.restored, id);
        assert.equal(record.frames, frames, id);
        assert.deepEqual(stations, record.stations, id);
      } else assert(!pass, id);
      const legs = r.路段.map((s) => {
        const [i, j] = s.路点下标闭区间;
        const a = stations[reverse ? r.路点.length - 1 - j : i],
          b = stations[reverse ? r.路点.length - 1 - i : j];
        return {
          id: s.编号,
          start: a?.t,
          end: b?.t,
          confirmed: !!(pass && space && a && b && a.t <= b.t),
        };
      });
      runs.set(id, { ...result, file, sha256: digest(bytes), legs });
    }
  return { runs, errors: logged.failures };
}

export function fillChecks(contract, images, walks, human) {
  const checks = contract.checks.map((row) => ({ ...row }));
  const records = uniqueMap(images, composite);
  assert.equal(checks.length, records.size);
  for (const row of checks) {
    const key = composite(row),
      original = records.get(key);
    for (const k of ["地点", "编号", "维度", "等级"]) assert.equal(row[k], original?.[k], key);
    if (row.编号.startsWith("V")) {
      assert(["未验证", "通过", "失败"].includes(original.状态), key);
      if (original.状态 !== "未验证") {
        assert(original.证据 && original.实测 !== undefined, key);
        Object.assign(row, original);
      }
      continue;
    }
    assert.equal(original.状态, "未验证", key);
    if (row.编号.startsWith("R")) {
      const [id, way, check] = row.编号.split("-");
      const live = walks.get(id + "-" + way);
      if (!live) continue;
      assert(["抵达", "落地"].includes(check));
      row.状态 = (check === "抵达" ? live.pass : live.space) ? "通过" : "失败";
      row.证据 = live.file;
      row.实测 =
        check === "抵达"
          ? {
              毫秒: live.ms,
              顺序命中: live.stations.length,
              终点误差: live.endError,
              最大位移: live.maxMove,
            }
          : {
              最高跳差: live.physics.jump,
              步长: live.physics.step,
              最高标高误差: live.maxRise,
              样本: live.physics.count,
            };
      continue;
    }
    const observed = human.get(key);
    assert(observed, key);
    row.状态 = observed.status;
    row.证据 = observed.files;
    row.实测 = observed.observed;
  }
  return checks;
}
export function summarize(c, images, checks, runs, form) {
  assert.deepEqual(c.version, images.version);
  const views = c.places.flatMap((p) => p.views.map((v) => images.details[v.id]));
  const count = views.filter(Boolean).length;
  assert.equal(count, Object.keys(images.details).length);
  const scenarios = c.exercises.map((s) => {
    const route = runs.get(s.路线 + "-" + s.方向);
    const ids = new Set(s.地点);
    const related = checks.filter((r) => ids.has(r.地点));
    const manual = form.get(s.编号);
    const value = images.scenarios.find((t) => t.id === s.编号);
    const completed = [...ids].every((k) => images.results[k].pass);
    const fail = related.filter((x) => x.状态 !== "通过").map(composite);
    const ok =
      completed &&
      !!route?.space &&
      !!route?.pass &&
      !!route?.restored &&
      manual.status === "通过" &&
      value.pass &&
      Number.isFinite(value.value) &&
      value.value >= c.rules.最低相似度 &&
      !fail.length;
    return {
      id: s.编号,
      route: s.路线 + "-" + s.方向,
      placeIds: [...ids],
      value: value.value,
      action: manual,
      allGates: ok,
      missingOrFailed: fail,
    };
  });
  const overview = {
    views: count,
    expected: views.length,
    matched: views.filter((v) => v?.pass).length,
    places: c.places.length,
    passedPlaces: Object.values(images.results).filter((x) => x.pass).length,
    routes: runs.size,
    passedRoutes: [...runs.values()].filter((r) => r.pass && r.space).length,
    restoredRoutes: [...runs.values()].filter((r) => r.restored).length,
    segments: [...runs.values()].flatMap((r) => r.legs).filter((s) => s.confirmed).length,
    expectedSegments: 2 * routes.reduce((n, r) => n + r.路段.length, 0),
    checks: checks.length,
    unmeasured: checks.filter((r) => r.状态 === "未验证").length,
    failed: checks.filter((r) => r.状态 === "失败").length,
    scenarios: scenarios.length,
    approved: scenarios.filter((s) => s.allGates).length,
    lowest: scenarios.every((s) => s.value !== null)
      ? Math.min(...scenarios.map((s) => s.value))
      : null,
  };
  return { overview, scenarios };
}

if (import.meta.main) {
  const [, , path, clientPath, imagePath, routePath] = process.argv;
  if (!path || !clientPath)
    throw Error("evaluate.mjs <observations-dir> <client-dir> [projection-dir replay-dir]");
  const dir = reviewDirectory(path),
    form = join(dir, "observations.json");
  const contract = readContract(),
    build = clientDigest(resolve(clientPath));
  if (!imagePath && !routePath) {
    assert(!existsSync(form), "Do not overwrite observations");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      form,
      JSON.stringify({ build, edition: layout, rows: register(contract) }, null, 2) + "\n",
      {
        flag: "wx",
      },
    );
    console.log("Review form", form, build);
  } else {
    const images = reviewDirectory(imagePath),
      live = reviewDirectory(routePath);
    const rows = readForm(form, build);
    const { results, assertions } = readProjections(images, layout);
    const human = humanRecords(rows, contract, dir);
    const { runs, errors } = gatherWalking(live, build);
    const checks = fillChecks(contract, assertions, runs, human);
    const { overview, scenarios } = summarize(contract, results, checks, runs, human);
    output(join(dir, "results.json"), checks);
    output(join(dir, "summary.json"), {
      version: contract.version,
      edition: layout,
      build,
      overview,
      scenarios,
      errors,
      journeys: [...runs.values()],
    });
    console.log(overview);
    if (
      errors.length ||
      overview.approved !== overview.scenarios ||
      overview.failed ||
      overview.unmeasured ||
      overview.matched !== overview.expected ||
      overview.passedPlaces !== overview.places ||
      overview.passedRoutes !== 2 * routes.length ||
      overview.restoredRoutes !== 2 * routes.length ||
      overview.segments !== overview.expectedSegments
    )
      process.exitCode = 1;
  }
}
