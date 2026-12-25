import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { join } from "node:path";

export const fileHash = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const distance = ([x, z], [u, v]) => Math.hypot(x - u, z - v);
const point = (sample) => [sample[1], sample[3]];

// Store the camera's actual arrival bearing. The final control edge
// matters on a winding path. The shot must correspond to the sample
// before any later camera turn, panel or reload.
export function approach(targets, state, sample) {
  const { x, y, z, yaw, pitch } = state;
  assert([x, y, z, yaw, pitch].every(Number.isFinite));
  assert.deepEqual([x, y, z, yaw], sample.slice(1, 5));
  const [a, b] = targets.slice(-2);
  assert(distance(a, b) > 0);
  const delta = yaw - Math.atan2(a[0] - b[0], a[1] - b[1]);
  return {
    朝向弧度: yaw,
    俯仰弧度: pitch,
    偏角度: (Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) * 180) / Math.PI,
  };
}

// Check real key input separately from simulated walkability, including order,
// controls, facing-independent stops, discontinuities, and restored position.
export function verifyJourneys(dir, route, html, contract, physics) {
  const id = route.编号,
    report = read(join(dir, "journeys.json"));
  assert.equal(report.dataset, contract.sha256);
  assert.equal(report.html, html);
  assert.deepEqual(report.viewport, { width: 1024, height: 600 });
  const json = join(dir, id + ".json");
  const { trace, ...body } = read(json);
  assert.deepEqual(
    body,
    report.reports.find((r) => r.id === id),
  );
  assert.equal(body.core, route.核心);
  assert(body.continuous && !body.failure && body.restored && !body.errors.length, id);
  assert(physics.id === id && !physics.error && physics.core === route.核心);
  assert.equal(body.steps.length, route.路段.length * 2);
  assert.equal(physics.segments.length, body.steps.length);
  const shots = new Map(body.photos.map((p) => [p.tag, p]));
  assert.equal(shots.size, body.photos.length);
  for (const p of shots.values()) {
    assert(/^[a-z0-9-]+$/i.test(p.tag));
    assert.equal(fileHash(join(dir, id + "-" + p.tag + ".jpg")), p.sha256, p.tag);
  }
  const start = route.停靠点XZ[0];
  const pose = (s) => [s.x, s.z];
  for (const p of [
    pose(shots.get("start").state),
    pose(shots.get("resume").state),
    pose(body.restored),
    point(trace[0]),
    point(trace.at(-1)),
  ]) {
    assert(distance(p, start) <= 0.45, id + " start or restore");
  }
  for (let i = 1; i < trace.length; i++) {
    const a = trace[i - 1],
      b = trace[i];
    const dt = b[0] - a[0];
    assert(b.length === 6 && b.every(Number.isFinite) && dt > 0 && dt <= 160, id + " sample " + i);
    assert(distance(point(a), point(b)) < 0.95, id + " discontinuity " + i);
  }
  let cursor = 1,
    step = 0;
  const legs = [];
  for (const back of [false, true]) {
    const begin = trace[cursor - 1][0];
    for (const segment of back ? [...route.路段].reverse() : route.路段) {
      const name = segment.编号 + (back ? "-back" : "-out");
      const p = body.steps[step],
        physical = physics.segments[step++];
      assert(p.leg === name && p.drift <= 0.45 && p.begin === cursor && p.end >= p.begin, name);
      assert(physical.id === segment.编号 + (back ? "返" : "去") && physical.delta <= 0.45, name);
      const targets = back ? [...segment.控制点XZ].reverse() : segment.控制点XZ;
      const samples = trace.slice(cursor - 1, p.end + 1);
      let at = 0;
      for (const target of targets) {
        while (at < samples.length && distance(point(samples[at]), target) > 0.45) at++;
        assert(at < samples.length, name + " missed " + target);
      }
      const shot = shots.get(name);
      assert(
        shot &&
          shot.state.ride === "walk" &&
          shot.state.panel === "walk" &&
          shot.state.perspective === "first",
      );
      assert(distance(pose(shot.state), targets.at(-1)) <= 0.45, name);
      assert(distance(point(trace[p.end]), targets.at(-1)) <= 0.45, name);
      assert(Math.abs(distance(pose(shot.state), targets.at(-1)) - p.drift) < 1e-6);
      legs.push({
        方向: name,
        ...approach(targets, shot.state, trace[p.end]),
        终点误差米: p.drift,
        轨迹范围: [cursor, p.end],
        画面: shot.sha256,
        米: physical.metres,
      });
      cursor = p.end + 1;
    }
    assert(trace[cursor - 1][0] - begin <= route.单向超时秒 * 1000, id);
  }
  assert.equal(trace.length, cursor);
  return {
    路线: id,
    核心: route.核心,
    文件: fileHash(json),
    起点: shots.get("start").sha256,
    恢复: shots.get("resume").sha256,
    路段: legs,
  };
}

// Independent facility actions include deliberate contact. A collision is
// successful only if motion stops on the approach side and the player can
// withdraw continuously. The contact location does not replace the saved stop.
export function verifyActivity(dir, route, html, contract, browser) {
  const id = route.编号,
    report = read(join(dir, "journeys.json"));
  assert.equal(report.dataset, contract.sha256);
  assert.equal(report.html, html);
  assert.equal(report.browser, browser);
  assert.deepEqual(report.viewport, { width: 1024, height: 600 });
  const json = join(dir, id + ".json");
  const { trace, ...body } = read(json);
  assert.deepEqual(
    body,
    report.reports.find((r) => r.id === id),
  );
  assert(body.continuous && !body.failure && body.restored && !body.errors.length, id);
  assert.equal(body.steps.length, route.路段.length);
  const shots = new Map(body.photos.map((p) => [p.tag, p]));
  assert.equal(shots.size, body.photos.length);
  for (const p of body.photos) {
    assert(/^[a-z0-9-]+$/i.test(p.tag));
    assert.equal(p.sha256, fileHash(join(dir, id + "-" + p.tag + ".jpg")), p.tag);
  }
  const start = route.停靠点XZ[0];
  for (const p of [body.restored, shots.get("resume").state, shots.get("start").state]) {
    assert(p.ride === "walk" && p.panel === "walk" && p.perspective === "first");
    assert(distance([p.x, p.z], start) <= 0.45, id + " saved stop");
  }
  for (const t of [trace[0], trace.at(-1)])
    assert(distance(point(t), start) <= 0.45, id + " return");
  for (let i = 1; i < trace.length; i++) {
    const t = trace[i],
      last = trace[i - 1],
      dt = t[0] - last[0];
    assert(
      t.length === 6 &&
        t.every(Number.isFinite) &&
        dt > 0 &&
        dt <= 160 &&
        distance(point(t), point(last)) <= 0.95,
      id + " motion " + i,
    );
  }
  assert(trace.at(-1)[0] - trace[0][0] <= 1000 * route.单向超时秒);
  let next = 1;
  const actions = [];
  for (const [i, segment] of route.路段.entries()) {
    const step = body.steps[i];
    const name = segment.编号 + "-out";
    assert.equal(step.leg, name);
    assert.equal(step.begin, next);
    assert.equal(step.contact, segment.contact);
    const shot = shots.get(name),
      p = shot.state;
    const [from, to] = segment.控制点XZ;
    const end = point(trace[step.end]);
    assert(distance(end, [p.x, p.z]) < 0.001 && p.ride === "walk" && p.panel === "walk");
    if (segment.location) assert.equal(p.location, segment.location, name + " location");
    if (segment.pitch !== undefined)
      assert(Math.abs(p.pitch - segment.pitch) < 0.006, name + " eye tilt");
    // These two trips include a full ascent and descent, independent
    // of the controller's own floor model. Check order and support on
    // every tread. Heights are rounded to centimetres by the UI.
    if ((id === "walk-035" || id === "walk-036") && (i === 1 || i === 2)) {
      const straight = id === "walk-035";
      const steps = Array.from(
        { length: straight ? 20 : 11 },
        (_, j) =>
          (straight ? 0.022 : 0.026) - (3.15 * (straight ? j : Math.max(0, 2 * j - 1))) / 20,
      );
      const levels = trace.slice(step.begin - 1, step.end + 1).map((t) => t[2]);
      if (i === 1) levels.reverse();
      assert(
        Math.abs(levels[0]) < 0.04 && Math.abs(levels.at(-1) + 3.15) < 0.04,
        name + " landings",
      );
      let cursor = 0;
      for (const y of steps) {
        while (cursor < levels.length && Math.abs(levels[cursor] - y) > 0.006) cursor++;
        assert(cursor < levels.length, name + " missing support " + y);
        cursor++;
      }
      for (let k = 1; k < levels.length; k++) {
        const drop = levels[k - 1] - levels[k];
        assert(drop >= -0.035 && drop <= (straight ? 0.17 : 0.33), name + " discontinuous support");
      }
    }
    if (segment.look) {
      const a = Math.atan2(end[0] - segment.look[0], end[1] - segment.look[1]);
      assert(Math.cos(p.yaw - a) > 0.999, name + " view direction");
    }
    const drift = distance(end, to);
    assert(Math.abs(drift - step.drift) < 1e-6);
    if (segment.contact) {
      const signed = ([x, z]) =>
        ((to[0] - x) * (to[0] - from[0]) + (to[1] - z) * (to[1] - from[1])) / distance(from, to);
      assert(drift <= 0.59 && signed(end) >= 0.315 && signed(end) <= 0.535, name);
      const part = trace.slice(step.begin, step.end + 1);
      assert(part.length >= 10 && part.every((t) => signed(point(t)) >= 0.3), name + " crossing");
      assert(
        part.slice(-9).every((t) => distance(point(t), end) < 0.08),
        name + " stop",
      );
    } else assert(drift <= 0.45, name);
    actions.push({
      目标: to,
      接触: segment.contact ?? null,
      ...(segment.location ? { 楼号: p.location } : {}),
      误差或止步距离米: drift,
      轨迹范围: [next, step.end],
      画面: shot.sha256,
    });
    next = step.end + 1;
  }
  assert.equal(next, trace.length);
  return {
    编号: id,
    文件: fileHash(json),
    起点: shots.get("start").sha256,
    恢复: shots.get("resume").sha256,
    检查: actions,
  };
}
