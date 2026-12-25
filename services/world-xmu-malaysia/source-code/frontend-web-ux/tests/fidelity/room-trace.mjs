import assert from "node:assert/strict";
export function delta(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
export function decode(v, height) {
  assert(v?.length === 16 && v.every(Number.isFinite), "No view matrix on the rendered room");
  const position = (i) => -(v[i] * v[12] + v[i + 1] * v[13] + v[i + 2] * v[14]);
  return {
    x: position(0),
    floor: position(4) - height,
    z: position(8),
    pitch: Math.asin(-v[6]),
    yaw: Math.atan2(v[2], v[10]),
  };
}
export function closePose(p, q, error) {
  return (
    Math.abs(delta(p.yaw - q.yaw)) < error &&
    Math.abs(p.pitch - q.pitch) < error &&
    Math.hypot(p.x - q.x, p.floor - q.floor, p.z - q.z) < error
  );
}

// Independent checks on the path reported by rendering. Use distance from
// the closest point on a segment/box, not the client's collision routine.
function projection(p, a) {
  const s = Math.sin(a.yaw),
    c = Math.cos(a.yaw),
    x = p.x - a.x,
    z = p.z - a.z;
  return [c * x - s * z, s * x + c * z];
}
function distance(p, a) {
  if (a.round) return Math.hypot(p.x - a.x, p.z - a.z) - a.w / 2;
  const [u, v] = projection(p, a);
  return Math.hypot(
    u - Math.max(-a.w / 2, Math.min(a.w / 2, u)),
    v - Math.max(-a.d / 2, Math.min(a.d / 2, v)),
  );
}
const span = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
function checkAt(p, { stops, levels }) {
  assert(
    levels.some((f) => distance(p, f) < 0.0001 && Math.abs(p.floor - f.y) < 0.0001),
    "No supporting surface",
  );
  let nearest = Infinity;
  for (const obstacle of stops) {
    if (obstacle.top <= p.floor + 0.02999 || obstacle.bottom >= p.floor + 1.79001) continue;
    nearest = Math.min(nearest, distance(p, obstacle));
  }
  assert(nearest >= 0.2797, "Penetration at " + JSON.stringify(p));
  return nearest;
}

export function checkTrace(run) {
  const { trace, legs, inputs, start, end, task, saved } = run;
  const base = task.walkStart ?? task.stations[0];
  const standing = task.walkingEyeHeight ?? task.eyeHeight;
  if (task.walkingEyeHeight !== undefined) {
    assert(task.walkStart && task.stations.length && ["190", "191"].includes(task.id));
    assert.equal(standing, 1.63);
    assert.equal(task.eyeHeight, task.id === "190" ? 1.37 : 1.225);
    assert(trace.slice(start).every((row) => row[1] !== "reference"));
  }
  if (task.walkStart) {
    const ui = run.shots.find((s) => s.key === task.id + "-ui");
    assert(ui && closePose(decode(ui.measurement.viewMatrix, standing), base, 0.0001));
  }
  const samples = trace.map((row) =>
    decode(row[2], row[1] === "reference" ? task.eyeHeight : standing),
  );
  assert(run.ok && !run.errors.length && task.id === run.id);
  assert(
    start > 0 &&
      end === samples.length - 2 &&
      start < end &&
      trace[start][1] === "start" &&
      trace[end][1] === "end",
  );
  assert(closePose(samples[start], base, 0.0001));
  assert(
    saved.id === task.id &&
      closePose(saved, samples[end], 0.0001) &&
      closePose(saved, samples[end + 1], 0.0001),
  );
  const elapsed = trace[end + 1][0] - trace[start][0];
  assert(elapsed > 0 && elapsed <= 180000);
  const steps = new Map();
  for (const [ms, action, key, dy] of inputs) {
    assert(!steps.has(ms));
    if (action === "drag") assert(Number.isFinite(key) && Number.isFinite(dy));
    else assert(["down", "up"].includes(action) && key === "w");
    steps.set(ms, action);
  }
  let held = false,
    longest = 0,
    metres = 0,
    turns = 0;
  for (let i = start + 1; i <= end; i++) {
    const last = samples[i - 1],
      p = samples[i];
    const event = steps.get(trace[i - 1][0]);
    if (event === "down") {
      assert(!held);
      held = true;
    }
    if (event === "up") {
      assert(held);
      held = false;
    }
    const seconds = (trace[i][0] - trace[i - 1][0]) / 1000;
    assert(seconds > 0 && seconds <= 0.12);
    const distance = span(p, last);
    metres += distance;
    longest = Math.max(longest, span(p, base));
    assert(distance <= (held ? 1.85 : 0) * seconds + 0.0001, "Movement without a step");
    if (distance > 0.001) {
      assert((last.x - p.x) * Math.sin(last.yaw) + (last.z - p.z) * Math.cos(last.yaw) > -0.0001);
      assert(Math.abs(last.floor - p.floor) < 0.216);
      if (Math.abs(last.floor - p.floor) < 0.0001)
        for (let j = 1; j < 5; j++)
          checkAt(
            {
              x: last.x + ((p.x - last.x) * j) / 5,
              z: last.z + ((p.z - last.z) * j) / 5,
              floor: p.floor,
            },
            task,
          );
    }
    if (Math.abs(delta(p.yaw - last.yaw)) > 0.001 || Math.abs(p.pitch - last.pitch) > 0.001) {
      assert.equal(event, "drag");
      turns++;
    }
    checkAt(p, task);
  }
  assert(
    !held &&
      longest > 0.48 &&
      metres > 1.1 &&
      turns >= task.walk.length * 2 &&
      span(samples[end], base) <= 0.45,
  );
  const collisions = [];
  let next = 0;
  for (const [index, [name, ...points]] of task.walk.entries()) {
    assert(name && points.length);
    const returns = [];
    for (const [j, point] of points.entries()) {
      const leg = legs[next++],
        p = samples[leg.end];
      assert(leg.begin >= start && leg.end <= end && leg.begin < leg.end);
      assert.equal(leg.phase, "out-" + index);
      assert.deepEqual(leg.to, point);
      assert.equal(leg.stop, j === points.length - 1);
      returns.unshift(samples[leg.begin]);
      const gap = span(p, { x: point[0], z: point[1] });
      if (!leg.stop) assert(gap < 0.075);
      else {
        const nearest = checkAt(p, task);
        assert(
          nearest <= 0.317 && leg.still >= 3 && gap > 0.14 && gap < 1.1,
          "No collision at " + name,
        );
        assert(span(samples[leg.end - 4], p) < 0.0002);
        assert(
          task.stops.some(
            (o) => distance({ x: point[0], z: point[1] }, o) < 0.08 && distance(p, o) < 0.317,
          ),
          "Wrong obstruction " + name,
        );
        collisions.push({ name, clearance: nearest, ms: trace[leg.end][0] });
      }
    }
    for (const waypoint of returns) {
      const leg = legs[next++];
      assert(
        leg.phase === "back-" + index && !leg.stop && span(samples[leg.end], waypoint) < 0.075,
      );
    }
    assert(span(samples[legs[next - 1].end], base) <= 0.45);
  }
  assert.equal(legs.length, next);
  return {
    elapsed,
    metres,
    turns,
    frames: end - start + 1,
    collisions,
    drift: span(samples[end], base),
  };
}
