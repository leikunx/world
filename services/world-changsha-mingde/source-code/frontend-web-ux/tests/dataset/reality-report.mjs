// bun .../reality-report.mjs CLIENT PRIVATE_RUN REPORT_DIR
// Keep full browser traces and student-facing screenshots private. The report can
// be recounted without any captures. Certification still requires the originals.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { loadSurvey, proof } from "./reality-contract.mjs";
import { checkCamera } from "./reality-camera.mjs";
import { completeReview, scoreReality } from "./reality-score.mjs";
import { clientDigest, digest } from "./client-digest.mjs";
import { judge } from "./replay.mjs";
import { reviewDirectory } from "../../../sculta/tests/compare-dataset.mjs";

const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const trace = (f) => JSON.parse(gunzipSync(readFileSync(f)).toString("utf8"));
const hashList = (items) => digest(items.sort().join("\n"));

export function validateFrame(survey, client, c, record, png) {
  const { sample, sha256, errors, requests } = record;
  assert.equal(record.client, client, c.编号);
  assert.equal(record.survey, survey.lock.根摘要, c.编号);
  assert.equal(record.id, c.编号);
  assert(
    record.ok && !errors.length && !sample.contextLost && sample.visible === "visible",
    c.编号,
  );
  assert(requests.length && requests.every(([, status]) => status >= 200 && status < 300), c.编号);
  assert(
    sample.interactive > 0 && sample.ms >= sample.interactive && sample.data.view === "first",
    c.编号,
  );
  assert.equal(sample.dpr, survey.conditions.设备像素比, c.编号);
  assert.deepEqual(checkCamera(c, sample, survey.conditions).failures, [], c.编号);
  assert.deepEqual(
    [png.readUInt32BE(16), png.readUInt32BE(20)],
    survey.conditions.视口像素,
    c.编号,
  );
  assert.equal(digest(png), sha256, c.编号);
}

function inspectFrames(survey, client, dir) {
  const observed = new Map();
  const plans = new Map(survey.cameras.map((c) => [c.编号, c]));
  const runs = [];
  for (const name of readdirSync(dir)
    .filter((n) => /^frames\d*$/.test(n))
    .sort()) {
    const base = join(dir, name),
      summary = read(join(base, "summary.json"));
    assert(summary.client === client && summary.survey === survey.lock.根摘要);
    assert.equal(summary.count, summary.counts);
    const files = readdirSync(base).filter((n) => /^M\d+-\d+\.json$/.test(n));
    assert.equal(files.length, summary.count);
    let valid = 0;
    for (const file of files) {
      const id = file.slice(0, -5);
      const camera = plans.get(id),
        record = read(join(base, file));
      assert(camera && !observed.has(id), id + " duplicated or unexpected");
      if (!record.ok) continue;
      validateFrame(survey, client, camera, record, readFileSync(join(base, id + ".png")));
      observed.set(id, digest(JSON.stringify(record)));
      valid++;
    }
    assert.equal(valid, summary.passed);
    runs.push(summary);
  }
  assert.equal(observed.size, plans.size, "Missing camera evidence");
  return { 机位数: observed.size, 机位摘要: hashList([...observed.values()]), 采样: runs };
}

export function validateWalk(r, reverse, raw) {
  const { events, samples, record } = raw;
  const id = r.编号 + (reverse ? "-back" : "-out");
  assert.equal(id, record.id);
  const path = reverse ? [...r.路点].reverse() : r.路点;
  assert.equal(samples.length, record.frames, id);
  assert(record.stops.length <= path.length, id);
  for (const [i, s] of record.stops.entries()) {
    assert.deepEqual(s.goal, path[i], id);
    const d = Math.hypot(s.x - path[i][0], s.z - path[i][1]);
    assert(
      s.mode === "walk" && !s.alt && d <= (i ? 0.3 : 0.015) && Math.abs(s.error - d) < 1e-6,
      id,
    );
  }
  if (record.ok) {
    assert.equal(record.errors.length, 0, id);
    assert.equal(path.length, record.stops.length, id);
    assert(
      events.length &&
        events.every((e) => e[3] === true) &&
        events.some((e) => e[1] === "keydown" && e[2] === "KeyW"),
      id,
    );
    assert(samples.length >= 2, id);
    let j = 0,
      distance = 0;
    for (const [i, row] of samples.entries()) {
      const [t, x, z, alt] = row;
      assert(alt === 0 && row[7] === "walk" && row[10] === "visible", id);
      if (i) {
        const prev = samples[i - 1];
        const delta = Math.hypot(x - prev[1], z - prev[2]);
        assert(t >= prev[0] && delta <= 0.7, id);
        distance += delta;
      }
      if (j < path.length && Math.hypot(x - path[j][0], z - path[j][1]) <= 0.3) j++;
    }
    assert.equal(j, path.length, id);
    assert(Math.abs(distance - record.total) < 1e-5, id);
  } else assert(record.errors.length > 0 || record.stops.length !== path.length, id);
  return record;
}

function inspectTrips(survey, client, dir) {
  const replay = read(join(dir, "routes", "replay.json")),
    extra = read(join(dir, "extra", "summary.json"));
  assert(replay.build === client && extra.client === client && extra.survey === survey.lock.根摘要);
  assert.equal(replay.edition, "photo");
  assert.equal(replay.failures.length, 0);
  assert.equal(replay.results.length + extra.results.length, survey.routes.size * 2);
  const trips = [],
    shots = readdirSync(join(dir, "shots"));
  for (const [key, r] of survey.routes) {
    const guide = key.startsWith("R");
    for (const back of [false, true]) {
      const id = key + (back ? "-back" : "-out"),
        base = join(dir, guide ? "routes" : "extra");
      const path = join(base, id + ".json"),
        evidence = trace(path + ".gz");
      const info = read(path);
      let ok;
      if (guide) {
        const judged = judge(r, back, evidence);
        // Simulated physics is diagnostic and depends on the current checkout.
        // Recompute acceptance from the versioned real player trace only.
        const { physics: _, ...measured } = judged;
        const { physics: __, ...saved } = info;
        assert.deepEqual(measured, saved, id);
        assert.deepEqual(
          replay.results.find((x) => x.id === info.id),
          info,
          id,
        );
        ok = info.pass && info.restored && info.space;
      } else {
        assert.deepEqual(validateWalk(r, back, evidence), info, id);
        assert.deepEqual(
          extra.results.find((x) => x.id === id),
          info,
          id,
        );
        ok = info.ok;
      }
      const captures = (guide ? shots : readdirSync(base)).filter(
        (n) => n.startsWith(id + "-") && n.endsWith(".jpg"),
      );
      assert(captures.length > 0 && (guide || captures.length >= info.stops.length), id);
      trips.push({
        方向: id,
        通过: ok,
        到站: (info.stations ?? info.stops).length,
        总站: r.路点.length,
        帧: info.frames,
        图片: captures.length,
        最大位移米: info.maxMove ?? info.max,
        标高误差米: info.maxRise ?? null,
        恢复: info.restored ?? null,
        异常: info.errors,
        轨迹摘要: digest(readFileSync(path + ".gz")),
        沿途摘要: hashList(
          captures.map((n) => digest(readFileSync(join(guide ? join(dir, "shots") : base, n)))),
        ),
      });
    }
  }
  return trips;
}

export function recount(survey, record) {
  assert.equal(record.现状版本, survey.lock.根摘要);
  assert(/^[a-f0-9]{64}$/.test(record.客户端));
  const expected = new Set(survey.rows.filter((r) => proof.has(r.等级)).map((r) => r.编号));
  const routes = new Map(record.路线.map((r) => [r.方向, r]));
  assert(routes.size === record.路线.length && routes.size === survey.routes.size * 2);
  for (const [id, r] of survey.routes) {
    for (const leg of ["-out", "-back"]) {
      const trip = routes.get(id + leg);
      assert(trip && trip.总站 === r.路点.length && trip.图片 > 0 && trip.帧 > 0, id + leg);
      if (trip.通过) {
        assert(trip.到站 === trip.总站 && !trip.异常.length && trip.最大位移米 <= 0.7, id + leg);
        if (id.startsWith("R"))
          assert(trip.恢复 && trip.标高误差米 !== null && trip.标高误差米 <= 0.04);
      }
    }
  }
  for (const item of record.逐项观察) {
    assert(expected.delete(item.编号), item.编号);
    const point = item.编号.slice(1, 4);
    assert(
      item.取景.some((id) => id.startsWith("M" + point + "-")),
      item.编号,
    );
  }
  assert.equal(expected.size, 0, "Missing source-backed observations");
  const rows = completeReview(survey, record.逐项观察);
  for (const row of rows) {
    if (row.维度 !== "交互" || row.状态 !== "通过") continue;
    assert(
      row.路线.every((k) => ["-out", "-back"].every((leg) => routes.get(k + leg)?.通过)),
      row.编号,
    );
  }
  return { rows, score: scoreReality(rows) };
}

export function certify(survey, src, dir) {
  const client = clientDigest(src),
    observations = read(join(dir, "observations.json"));
  assert.equal(observations.客户端, client);
  assert.equal(observations.现状版本, survey.lock.根摘要);
  const record = {
    ...observations,
    ...inspectFrames(survey, client, dir),
    路线: inspectTrips(survey, client, dir),
  };
  const { rows, score } = recount(survey, record);
  return { record, rows, score };
}
if (import.meta.main) {
  const [src, dir, out] = process.argv.slice(2);
  const survey = loadSurvey();
  if (src === "--recount") {
    const record = read(resolve(dir));
    if (out) {
      // Keep the first review immutable. Only an observation of this exact
      // client and survey may be reinterpreted after a documented second look.
      const changes = read(resolve(out)).filter((x) => x.客户端 === record.客户端);
      assert(changes.length > 0, "No matching review");
      const seen = new Set();
      for (const change of changes) {
        assert.equal(change.现状版本, record.现状版本);
        const before = change.原判,
          after = change.复核;
        assert(before.编号 === after.编号 && !seen.has(before.编号));
        seen.add(before.编号);
        const i = record.逐项观察.findIndex((row) => row.编号 === before.编号);
        assert.deepEqual(record.逐项观察[i], before);
        record.逐项观察[i] = after;
      }
    }
    const result = recount(survey, record);
    console.log(JSON.stringify(result.score.全校));
  } else {
    const dest = reviewDirectory(out);
    const result = certify(survey, resolve(src), reviewDirectory(dir));
    mkdirSync(dest, { recursive: true });
    for (const [key, value] of Object.entries(result))
      writeFileSync(join(dest, key + ".json"), JSON.stringify(value, null, 2) + "\n", {
        flag: "wx",
      });
    console.log(JSON.stringify(result.score.全校));
  }
}
