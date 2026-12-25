import assert from "node:assert/strict";
import { linkedWalks } from "./revisions.mjs";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { fileHash } from "./verify-journeys.mjs";
import { closePose, decode } from "./room-trace.mjs";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const indexViews = (live) => {
  const views = new Map();
  for (const item of Object.values(live.supplement))
    for (const [key, v] of Object.entries(item.取景)) views.set(key, v);
  return views;
};

// The room walk, instruments and captured frames are verified by verifyRooms.
// Additional shots have to come from the same physical panorama station,
// recorded before the walk starts. They have a separate evidence ledger.
export function collectSupplement(base, live, html, browser, rooms, register, ratings) {
  const folder = join(base, "rooms");
  const book = read(join(folder, "rooms.json"));
  assert.equal(book.dataset, live.contract.sha256);
  assert.equal(book.html, html);
  assert.equal(book.browser, browser);
  const file = join(base, "compared/supplement.json");
  register("supplement.json", fileHash(file));
  const byRoom = new Map(rooms.map((r) => [r.id, r]));
  const traces = new Map();
  const views = indexViews(live);
  const pairs = read(file);
  for (const pair of pairs) {
    const key = pair.key;
    const { 场景: id, 实拍: photo, 方位: yaw, 俯角: pitch, 原取景: origin } = views.get(key);
    assert(byRoom.has(id) && views.delete(key), key);
    if (!traces.has(id)) traces.set(id, read(join(folder, "walk-" + id + ".json")));
    const run = traces.get(id);
    const f = run.shots.find((s) => s.key === key);
    const source = run.task.stations.find((s) => s.photo === photo);
    assert(f && source && f.ms < run.trace[run.start][0], key);
    const pose = decode(f.measurement.viewMatrix, run.task.eyeHeight);
    const expected = {
      ...source,
      yaw: source.yaw + ((origin[0] - yaw) * Math.PI) / 180,
      pitch: (-pitch * Math.PI) / 180,
    };
    assert(closePose(pose, expected, 0.0001), key);
    assert.equal(pair.image, f.sha256, key);
    assert.equal(pair.image, fileHash(join(folder, key + ".png")), key);
  }
  for (const [k, v] of views) assert(!byRoom.has(v.场景), k + " missing frame");
  return { dataset: book.dataset, html, browser, pairs, ratings };
}

function verificationIndex(run, live) {
  const data = run.supplement;
  assert(data && run.evidence["supplement.json"]);
  assert.equal(data.dataset, live.contract.sha256);
  assert.equal(data.html, run.html);
  assert.equal(data.browser, run.browser);
  const views = indexViews(live);
  const matched = new Set();
  for (const p of data.pairs) {
    const v = views.get(p.key);
    const room = run.rooms.find((t) => t.id === p.room);
    const station = room?.cameras.find((f) => f.key === p.room + "-" + p.photo);
    assert(v && room && station && !matched.has(p.key), p.key);
    assert(p.room === v.场景 && p.photo === v.实拍 && p.source === v.原图SHA256, p.key);
    assert(p.image && p.image === run.evidence[p.key] && p.source === station.source, p.key);
    assert(station.image === run.evidence[station.key], p.key);
    assert(p.centreErrorPx >= 0 && p.centreErrorPx < 0.02 && Number.isFinite(p.MAE), p.key);
    assert.deepEqual(p.angles, [v.方位, v.俯角]);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const diff = p.transform[i][j] - station.transform[i][j];
        assert(Math.abs(diff) < 1e-6, p.key + " unregistered station");
      }
    matched.add(p.key);
  }
  for (const [key, view] of views) {
    if (run.rooms?.some((r) => r.id === view.场景))
      assert(matched.has(key), key + " missing image");
  }
  return matched;
}

export function supplementalObservations(run, live) {
  if (!run.supplement) {
    // A pre-interior baseline has no such captures. A replay which has
    // recorded these rooms must still include their matched comparisons.
    if (live.supplement) {
      assert(!run.evidence?.["supplement.json"]);
      for (const [key, v] of indexViews(live)) {
        assert(!run.evidence?.[key] && !run.rooms?.some((r) => r.id === v.场景), key);
      }
    }
    return [];
  }
  assert(live.supplement);
  const matched = verificationIndex(run, live);
  const output = [];
  const ratings = run.supplement.ratings;
  for (const [id, item] of Object.entries(live.supplement)) {
    const location = ratings[id];
    if (!location) {
      assert(
        Object.keys(item.取景).every((key) => !matched.has(key)),
        id + " unreviewed views",
      );
      continue;
    }
    const checks = item.待补转实证;
    assert.deepEqual(Object.keys(location).sort(), Object.keys(checks).sort());
    for (const [key, check] of Object.entries(checks)) {
      const [status, note] = location[key];
      const tags = check.画面;
      assert(["通过", "失败", "未验证"].includes(status) && note.trim(), id + key);
      const proof = new Set(tags);
      if (status !== "未验证") {
        assert(
          tags.every((t) => matched.has(t)),
          id + key,
        );
        const trips = check.实走 || status === "通过" ? linkedWalks(check) : [];
        for (const trip of trips) {
          const { 场景: room, 碰撞: names, 行走画面: samples } = trip;
          const walk = run.rooms.find((s) => s.id === room)?.walk;
          assert(
            walk &&
              names.length &&
              names.every((n) =>
                walk.collisions.some(
                  (c) => c.name === n && c.clearance >= 0.2797 && c.clearance <= 0.317,
                ),
              ),
            id + key,
          );
          assert(
            walk.drift <= 0.45 && walk.elapsed > 0 && walk.elapsed <= 180000 && walk.metres > 1.1,
            id + key,
          );
          assert(
            walk.evidence && walk.evidence === run.evidence["walk-" + room] && walk.samples,
            id + key,
          );
          assert(samples.length === names.length && new Set(names).size === names.length, id + key);
          for (const [i, k] of samples.entries()) {
            const sample = walk.samples[k];
            const match = k.match(/^(\d{3})-(out|approach)-(\d+)$/);
            assert(
              match &&
                match[1] === room &&
                sample?.name === names[i] &&
                sample.image === run.evidence[k],
              id + key,
            );
            const hit = walk.collisions[Number(match[3])];
            assert(
              hit?.name === sample.name && sample.ms >= 0 && Number.isFinite(hit.ms),
              id + key,
            );
            if (match[2] === "out")
              assert(sample.ms >= hit.ms && sample.ms - hit.ms <= 120, id + key);
            else
              assert(
                sample.ms <= hit.ms &&
                  sample.ms >= (walk.collisions[Number(match[3]) - 1]?.ms ?? 0),
                id + key,
              );
            proof.add(k);
          }
          proof.add("walk-" + room);
        }
        assert(
          [...proof].every((t) => run.evidence[t]),
          id + key,
        );
      }
      output.push({
        地点: id,
        编号: key,
        状态: status,
        说明: note,
        证据: [...proof].filter((t) => run.evidence[t]).join("、"),
      });
    }
    if (item.原空间加验 && !run.reviews[id]?.未验证.includes("空间-1")) {
      assert(
        run.reviews[id]?.依据.includes("guide-" + id) && run.floors?.some((s) => s.id === id),
        id,
      );
      assert(
        item.原空间加验.every((t) => matched.has(t) && run.reviews[id].依据.includes(t)),
        id,
      );
    }
  }
  assert(Object.keys(ratings).every((k) => live.supplement[k]));
  return output;
}
