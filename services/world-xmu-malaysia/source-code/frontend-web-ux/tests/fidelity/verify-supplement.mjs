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
// Reverse turns from a panorama are recorded before the walk. Ordinary
// photographs use independently registered save poses in a fresh page.
// Their evidence cannot be substituted for any part of the walking trace.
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
    const {
      场景: id,
      实拍: photo,
      方位: yaw,
      俯角: pitch,
      原取景: origin,
      定点实拍: still,
    } = views.get(key);
    assert(byRoom.has(id) && views.delete(key), key);
    if (!traces.has(id)) traces.set(id, read(join(folder, "walk-" + id + ".json")));
    const run = traces.get(id);
    if (still) {
      const images = book.results.find((t) => t.id === id).stills;
      const found = images.filter((s) => s.key === key);
      assert.equal(found.length, 1, key);
      const f = found[0];
      assert(
        f.id === id &&
          f.photo === photo &&
          f.height === (run.task.walkingEyeHeight ?? run.task.eyeHeight),
        key,
      );
      assert.deepEqual(f.measurement.size, [960, 540]);
      assert(f.measurement.dpr === 1 && f.measurement.frames > 0 && f.height === pair.height, key);
      assert(closePose(decode(f.measurement.viewMatrix, f.height), still.站位, 0.0001), key);
      assert.equal(pair.image, f.sha256, key);
      assert.equal(pair.image, fileHash(join(folder, key + ".png")), key);
      register(key, pair.image);
      continue;
    }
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
  for (const row of book.results)
    for (const f of row.stills ?? []) {
      assert(
        pairs.some((p) => p.still && p.key === f.key && p.room === row.id && p.image === f.sha256),
        f.key,
      );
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
    assert(v && room && !matched.has(p.key), p.key);
    assert(p.room === v.场景 && p.photo === v.实拍 && p.source === v.原图SHA256, p.key);
    assert(p.image && p.image === run.evidence[p.key], p.key);
    assert(p.centreErrorPx >= 0 && p.centreErrorPx < 0.02 && Number.isFinite(p.MAE), p.key);
    assert.deepEqual(p.angles, [v.方位, v.俯角]);
    let reference;
    if (v.定点实拍) {
      assert.deepEqual(p.still, v.定点实拍, p.key);
      const { x, z, yaw, floor } = v.定点实拍.站位;
      assert(p.height > 1 && p.height < 2 && run.evidence["walk-" + p.room], p.key);
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      reference = [
        [c, 0, s, x],
        [0, 1, 0, floor + p.height],
        [-s, 0, c, z],
        [0, 0, 0, 1],
      ];
    } else {
      const station = room.cameras.find((f) => f.key === p.room + "-" + p.photo);
      assert(!p.still && station && station.source === p.source, p.key);
      assert(station.image === run.evidence[station.key], p.key);
      reference = station.transform;
    }
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const diff = p.transform[i][j] - reference[i][j];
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

export function supplementalObservations(run, live, requests = live.supplement) {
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
  // A comparison with a published build can request only the new
  // observations. The full camera inventory for its rooms is still required.
  for (const [id, item] of Object.entries(requests)) {
    assert.equal(item, live.supplement[id], id);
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
          const visit = run.rooms.find((s) => s.id === room);
          const walk = trip.支线 ? visit?.excursions?.[trip.支线] : visit?.walk;
          const prefix = trip.支线 ? room + "-" + trip.支线 : room;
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
            walk.evidence && walk.evidence === run.evidence["walk-" + prefix] && walk.samples,
            id + key,
          );
          assert(samples.length === names.length && new Set(names).size === names.length, id + key);
          for (const [i, k] of samples.entries()) {
            const sample = walk.samples[k];
            assert(k.startsWith(prefix + "-"), k);
            const match = k.slice(prefix.length + 1).match(/^(out|approach)-(\d+)$/);
            assert(
              match && sample?.name === names[i] && sample.image === run.evidence[k],
              id + key,
            );
            const hit = walk.collisions[Number(match[2])];
            assert(
              hit?.name === sample.name && sample.ms >= 0 && Number.isFinite(hit.ms),
              id + key,
            );
            if (match[1] === "out")
              assert(sample.ms >= hit.ms && sample.ms - hit.ms <= 120, id + key);
            else
              assert(
                sample.ms <= hit.ms &&
                  sample.ms >= (walk.collisions[Number(match[2]) - 1]?.ms ?? 0),
                id + key,
              );
            proof.add(k);
          }
          proof.add("walk-" + prefix);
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
  assert(Object.keys(ratings).every((k) => requests[k]));
  return output;
}
