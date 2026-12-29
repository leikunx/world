// Measure the existing support and the two visible surface edges. No terrain export.
import { Raycaster, Vector3 } from "three";
import recreation from "../../../data/osm/recreation.json";
import { sportsLocal, sportsPoint } from "../../frontend-web-ux/src/pages/home/sports-coordinates";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { inTrack } from "./spatial-approach-probe.mjs";

const outer = recreation.track.r20294581.outer[0].map((p) => sportsLocal(...p));
// Fixed reference from the safety strip in haiyun-approach.ts at the inspected revision.
const stripEnd = 8.95;
const probes = [8.93, 8.975, 9.015];

// Half-open edge convention. A tangent may contribute a pair of equal positions.
export function cuts(points, axis, value) {
  if (![0, 1].includes(axis) || !Number.isFinite(value) || points.length < 3)
    throw Error("Bad cut");
  const other = 1 - axis,
    out = [];
  let a = points.at(-1);
  for (const b of points) {
    if (!Array.isArray(b) || b.length !== 2 || ![...b].every(Number.isFinite))
      throw Error("Bad vertex");
    if (a[axis] > value !== b[axis] > value) {
      const t = (value - a[axis]) / (b[axis] - a[axis]);
      out.push(a[other] + t * (b[other] - a[other]));
    }
    a = b;
  }
  return out.sort((a, b) => a - b);
}

export function stripBounds() {
  const first = (v) => cuts(outer, 1, v)[0];
  const start = 268;
  const [join] = cuts(outer, 0, stripEnd);
  if (!(start < join && join < 281) || outer.some(([, v]) => v > start && v < join))
    throw Error("Recheck the straight boundary at the start of the strip");
  const width = first(start) - stripEnd;
  if (!(width > 0) || Math.abs(first(join) - stripEnd) > 1e-8) throw Error("Unexpected edge");
  return {
    stripEnd,
    start,
    join,
    width,
    planGapM2: (width * (join - start)) / 2,
    cuts: probes.map((u) => ({ u, v: cuts(outer, 0, u) })),
  };
}

export function counts(samples) {
  let missed = 0,
    longest = 0,
    run = 0,
    worst = null;
  for (const s of samples) {
    if (!Number.isFinite(s.gap)) throw Error("Missing support or surface");
    if (!worst || Math.abs(s.gap) > Math.abs(worst.gap)) worst = s;
    if (Math.abs(s.gap) >= 0.04) {
      missed++;
      longest = Math.max(longest, ++run);
    } else run = 0;
  }
  if (!worst) throw Error("No walk samples");
  return { frames: samples.length, missed, longest, worst };
}

async function inspect(high) {
  const { campusScene } = await import("../../frontend-web-ux/tests/campus-fixture");
  const { staticRays } = await import("../../frontend-web-ux/tests/camera-occlusion");
  const { game, scene } = campusScene(high),
    cast = staticRays(scene.children);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2.5);
  function read(full = false) {
    const { x, z } = game.player;
    if (
      game.solid(x, z, 0.34) ||
      !game.walkingOnGround ||
      game.underground ||
      game.onOverpass ||
      game.footSupport?.floor
    )
      throw Error("Not an outdoor, unobstructed walk");
    const foot = game.height;
    ray.ray.origin.set(x, foot + 0.56, z);
    const face = cast(ray)[0]?.point.y;
    if (!Number.isFinite(foot) || !Number.isFinite(face)) throw Error("No ray contact");
    if (full) {
      const other = ray.intersectObjects(scene.children, true)[0]?.point.y;
      if (!Number.isFinite(other) || Math.abs(other - face) > 1e-5) throw Error("Ray mismatch");
    }
    const [u, v] = sportsLocal(x, z);
    return {
      u,
      v,
      x,
      z,
      ground: terrainHeight(x, z),
      foot,
      face,
      gap: foot - face,
      inTrack: inTrack([x, z]),
    };
  }
  function start(u, v, yaw) {
    game.reset();
    const [x, z] = sportsPoint(u, v);
    if (!game.walkTo({ x, z }, yaw) || Math.hypot(x - game.player.x, z - game.player.z) > 1e-6)
      throw Error("Cannot start at " + [u, v]);
    return game.relocations;
  }
  const samples = probes.flatMap((u) =>
    [269, 270, 272].map((v) => {
      start(u, v, 0);
      return read(true);
    }),
  );
  const walks = [];
  for (const u of probes)
    for (const reverse of [false, true]) {
      const [a, b] = reverse ? [273.4, 268.2] : [268.2, 273.4];
      const [x, z] = sportsPoint(u, a),
        [endX, endZ] = sportsPoint(u, b);
      const initial = start(u, a, Math.atan2(endX - x, z - endZ));
      const frames = [];
      let previous = game.height,
        maxStepM = 0;
      for (;;) {
        if (game.relocations !== initial || frames.length >= 360) throw Error("Interrupted walk");
        const p = read();
        if (Math.abs(p.u - u) > 1e-6) throw Error("Left the inspection line");
        maxStepM = Math.max(maxStepM, Math.abs(p.foot - previous));
        previous = p.foot;
        frames.push(p);
        const dx = endX - p.x,
          dz = p.z - endZ,
          remaining = Math.hypot(dx, dz);
        if (remaining < 0.045) break;
        const turn = Math.atan2(dx, dz) - game.view,
          amount = Math.min(1, remaining * 3);
        game.tick(1 / 60, amount * Math.sin(turn), amount * Math.cos(turn), false, false);
      }
      walks.push({ u, reverse, maxStepM, ...counts(frames) });
    }
  return { high, samples, walks };
}

if (import.meta.main) {
  const bounds = stripBounds();
  const details = [await inspect(false), await inspect(true)];
  console.log(
    JSON.stringify(
      { frame: "SIM-1", unit: "game m", fieldMeasurement: false, bounds, details },
      null,
      2,
    ),
  );
  if (
    details.some(
      (d) => d.walks.some((r) => r.missed || r.maxStepM > 0.245) || counts(d.samples).missed,
    )
  )
    process.exitCode = 1;
}
