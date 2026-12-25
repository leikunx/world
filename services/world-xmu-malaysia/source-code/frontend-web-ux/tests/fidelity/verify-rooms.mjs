import assert from "node:assert/strict";
import { linkedWalks } from "./revisions.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileHash } from "./verify-journeys.mjs";
import { decode, closePose, checkTrace } from "./room-trace.mjs";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
// Each branch starts in its own game session and must return and reload
// within the same limits as the main trip. A route name is part of every
// frame and trace id so that neighbouring doors cannot share evidence.
function verifyTrip(folder, task, run, digest, register, trips, route = "") {
  const prefix = route ? task.id + "-" + route : task.id;
  assert.equal(run.id, task.id);
  assert.deepEqual(run.task, task, prefix);
  const walk = checkTrace(run);
  register("walk-" + prefix, digest);
  const shots = new Map();
  for (const f of run.shots) {
    assert(f.key.startsWith(prefix + "-") && /^[a-zA-Z0-9-]+$/.test(f.key));
    assert(!shots.has(f.key), f.key);
    assert.deepEqual(f.measurement.size, [960, 540]);
    assert.equal(f.measurement.dpr, 1);
    assert.equal(fileHash(join(folder, f.key + ".png")), f.sha256, f.key);
    register(f.key, f.sha256);
    shots.set(f.key, f);
  }
  const required = [
    "ui",
    "start",
    "end",
    "reload",
    ...(route ? [task.stations[0].photo] : ["right", "back", "left"]),
    ...task.walk.flatMap((_, i) => ["out-" + i, "back-" + i]),
  ];
  for (const tag of required) assert(shots.has(prefix + "-" + tag), prefix + "-" + tag);
  assert.equal(shots.get(prefix + "-reload").sha256, shots.get(prefix + "-end").sha256);
  const height = task.walkingEyeHeight ?? task.eyeHeight;
  function at(shot, row) {
    assert(row && row[0] === shot.ms, shot.key);
    assert(
      closePose(decode(shot.measurement.viewMatrix, height), decode(row[2], height), 0.0001),
      shot.key,
    );
  }
  for (const [tag, index] of [
    ["start", run.start],
    ["end", run.end],
    ["reload", run.end + 1],
  ]) {
    at(shots.get(prefix + "-" + tag), run.trace[index]);
  }
  const frames = new Set(trips.filter((t) => (t.支线 ?? "") === route).flatMap((t) => t.行走画面));
  if (route || frames.size) {
    walk.evidence = digest;
    walk.samples = {};
    for (const key of frames) {
      const shot = shots.get(key);
      // A prior game may predate one or more supplemental approaches.
      if (!shot) continue;
      assert(key.startsWith(prefix + "-"), key);
      const match = key.slice(prefix.length + 1).match(/^(out|approach)-(\d+)$/);
      assert(match, key);
      const i = Number(match[2]);
      const record = run.trace.find((row) => row[0] === shot.ms);
      assert(record && record[1] === "out-" + i, key);
      at(shot, record);
      walk.samples[key] = { name: task.walk[i][0], ms: shot.ms, image: shot.sha256 };
    }
  }
  return { walk, shots };
}

export function verifyRooms(base, live, html, browser, register, reviews, ratings) {
  const folder = join(base, "rooms");
  const book = read(join(folder, "rooms.json"));
  const measurement = join(base, "compared", "local.json");
  const mapped = read(measurement);
  const pairs = new Map(mapped.map((p) => [p.key, p]));
  assert.equal(pairs.size, mapped.length);
  assert.equal(book.dataset, live.contract.sha256);
  assert.equal(book.html, html);
  assert.equal(book.map, fileHash(join(base, "dist/client/sandbox.html")));
  assert.equal(book.browser, browser);
  assert.deepEqual(book.viewport, { width: 960, height: 540 });
  assert.deepEqual(book.results.map((a) => a.id).sort(), Object.keys(ratings).sort());
  register("rooms.json", fileHash(join(folder, "rooms.json")));
  register("local.json", fileHash(measurement));
  const output = [];
  for (const { id, sha256, ok, excursions = {} } of book.results) {
    const place = live.index.地点.find((p) => p.编号 === id);
    const path = join(folder, "walk-" + id + ".json");
    // The public directory and an independently modelled visit to the
    // same facility have different evidence. Never replace a floor test.
    const shared = place?.类型 === "导向" && live.supplement?.[id]?.门前或室内实走;
    assert(
      ok &&
        (shared
          ? reviews[id]?.依据.includes("guide-" + id)
          : place?.类型 === "局部" && !reviews[id]),
      id,
    );
    assert.equal(fileHash(path), sha256, id);
    const run = read(path);
    const task = run.task;
    assert.equal(id, run.id);
    assert.equal(place.目录, id + "-" + task.name);
    const trips = Object.values(live.supplement ?? {})
      .flatMap((s) => Object.values(s.待补转实证))
      .flatMap(linkedWalks)
      .filter((t) => t.场景 === id);
    const { walk, shots } = verifyTrip(folder, task, run, sha256, register, trips);
    const branches = {};
    assert.deepEqual(Object.keys(excursions).sort(), Object.keys(task.excursions ?? {}).sort(), id);
    for (const [route, digest] of Object.entries(excursions)) {
      assert(/^[a-z]+$/.test(route), route);
      const path = join(folder, "walk-" + id + "-" + route + ".json");
      assert.equal(fileHash(path), digest, route);
      const expected = { ...task, walk: task.excursions[route] };
      const branch = verifyTrip(folder, expected, read(path), digest, register, trips, route);
      for (const tag of ["start", task.stations[0].photo]) {
        assert.equal(
          branch.shots.get(id + "-" + route + "-" + tag).sha256,
          shots.get(id + "-" + tag).sha256,
          tag,
        );
      }
      branches[route] = branch.walk;
    }
    const cameras = [];
    for (const s of task.stations) {
      const key = id + "-" + s.photo;
      const pair = pairs.get(key),
        shot = shots.get(key);
      assert(pair && shot && pair.image === shot.sha256, key);
      assert(pair.centreErrorPx >= 0 && pair.centreErrorPx < 0.02 && Number.isFinite(pair.MAE));
      assert(closePose(s, decode(shot.measurement.viewMatrix, task.eyeHeight), 0.0001));
      assert(live.index.资料清单.some((f) => f.SHA256 === pair.source && f.地点.includes(id)));
      pairs.delete(key);
      cameras.push(pair);
    }
    output.push({
      id,
      cameras,
      walk,
      ...(Object.keys(branches).length ? { excursions: branches } : {}),
    });
    if (shared) {
      assert.deepEqual(ratings[id], { 同验导向: "guide-" + id });
      reviews[id].依据.push(...shots.keys(), "walk-" + id);
      continue;
    }
    const [flags, note] = ratings[id];
    const items = live.cases.filter(
      (s) => s.地点 === id && ["可见属性", "同向图像", "往返实玩"].includes(s.判法),
    );
    assert(flags.length === items.length && /^[+?-]+$/.test(flags) && note.trim(), id);
    const review = {
      通过: [],
      失败: [],
      未验证: [],
      依据: [...shots.keys(), "walk-" + id],
      说明: note,
    };
    for (const [i, s] of items.entries()) {
      if (s.判法 === "同向图像" && flags[i] !== "?")
        assert(
          cameras.some((p) => p.key === id + "-" + s.来源),
          s.编号,
        );
      const status = { "+": "通过", "-": "失败", "?": "未验证" }[flags[i]];
      review[status].push(s.编号);
    }
    reviews[id] = review;
  }
  assert.equal(pairs.size, 0);
  return output;
}
