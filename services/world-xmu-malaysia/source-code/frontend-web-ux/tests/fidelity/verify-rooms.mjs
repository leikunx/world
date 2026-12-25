import assert from "node:assert/strict";
import { linkedWalks } from "./revisions.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileHash } from "./verify-journeys.mjs";
import { decode, closePose, checkTrace } from "./room-trace.mjs";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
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
  for (const { id, sha256, ok } of book.results) {
    const place = live.index.地点.find((p) => p.编号 === id);
    const path = join(folder, "walk-" + id + ".json");
    assert(ok && place?.类型 === "局部" && !reviews[id], id);
    assert.equal(fileHash(path), sha256, id);
    const run = read(path);
    const task = run.task;
    assert.equal(id, run.id);
    assert.equal(place.目录, id + "-" + task.name);
    const walk = checkTrace(run);
    register("walk-" + id, sha256);
    const shots = new Map();
    for (const f of run.shots) {
      assert(f.key.startsWith(id + "-") && /^[a-zA-Z0-9-]+$/.test(f.key));
      assert.deepEqual(f.measurement.size, [960, 540]);
      assert.equal(f.measurement.dpr, 1);
      assert.equal(fileHash(join(folder, f.key + ".png")), f.sha256, f.key);
      register(f.key, f.sha256);
      shots.set(f.key, f);
    }
    for (const tag of [
      "ui",
      "right",
      "back",
      "left",
      "start",
      "end",
      "reload",
      ...task.walk.map((_, i) => "out-" + i),
    ])
      assert(shots.has(id + "-" + tag), id + "-" + tag);
    assert.equal(shots.get(id + "-reload").sha256, shots.get(id + "-end").sha256);
    if (live.supplement) {
      // Match an action's frame to the measured phase, pose and timestamp of
      // the same trip. A still image from another stop cannot stand in for it.
      const checks = Object.values(live.supplement).flatMap((s) => Object.values(s.待补转实证));
      const frames = new Set(
        checks
          .flatMap(linkedWalks)
          .filter((t) => t.场景 === id)
          .flatMap((t) => t.行走画面),
      );
      if (frames.size) {
        walk.evidence = sha256;
        walk.samples = {};
        for (const key of frames) {
          const shot = shots.get(key);
          // Earlier builds may predate an extra approach or an entire trip.
          if (!shot) continue;
          const match = key.match(/^\d{3}-(out|approach)-(\d+)$/);
          assert(match, key);
          const i = Number(match[2]);
          const record = run.trace.find((row) => row[0] === shot.ms);
          assert(record && record[1] === "out-" + i, key);
          const height = task.walkingEyeHeight ?? task.eyeHeight;
          assert(
            closePose(
              decode(shot.measurement.viewMatrix, height),
              decode(record[2], height),
              0.0001,
            ),
            key,
          );
          walk.samples[key] = { name: task.walk[i][0], ms: shot.ms, image: shot.sha256 };
        }
      }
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
    output.push({ id, cameras, walk });
  }
  assert.equal(pairs.size, 0);
  return output;
}
