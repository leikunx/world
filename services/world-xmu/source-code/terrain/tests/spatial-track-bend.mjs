// Fixed reference area from the existing game deck. No inferred field outline.
import { Raycaster, Vector3 } from "three";
import recreation from "../../../data/osm/recreation.json";
import { sportsLocal, sportsPoint } from "../../frontend-web-ux/src/pages/home/sports-coordinates";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { inTrack } from "./spatial-approach-probe.mjs";
import { cuts } from "./spatial-track-strip.mjs";

const track = recreation.track.r20294581;
const local = (ring) => ring.map((p) => sportsLocal(...p));
const outer = local(track.outer[0]);
const inner = local(track.inner[0]);
const west = 8.95,
  east = 17.5,
  start = 305,
  end = 309;

// Integrate the final linear pieces of the mapped boundary by trapezoids.
// Refuse ambiguous sections if the map changes instead of bridging holes.
export function bendExtent() {
  if (
    track.outer.length !== 1 ||
    track.inner.length !== 1 ||
    Math.min(...inner.map(([u]) => u)) <= east
  )
    throw Error("Recheck track rings");
  const stations = [
    ...new Set([
      west,
      east,
      ...outer.filter(([u, v]) => u > west && u < east && v >= start && v <= end).map(([u]) => u),
    ]),
  ].sort((a, b) => a - b);
  const edge = (u) => {
    const range = cuts(outer, 0, u);
    if (range.length !== 2 || !(range[0] < start && range[1] > start && range[1] < end))
      throw Error("Recheck bend at " + u);
    return range[1];
  };
  const breaks = stations.map((u) => [u, edge(u)]);
  let outsideM2 = 0;
  for (let i = 1; i < breaks.length; i++) {
    const [u, v] = breaks[i - 1],
      [x, z] = breaks[i];
    if (Math.abs(edge((u + x) / 2) - (v + z) / 2) > 1e-8) throw Error("Nonlinear cut");
    outsideM2 += (x - u) * (end - (v + z) / 2);
  }
  return { west, east, start, end, breaks, sectionM2: (east - west) * (end - start), outsideM2 };
}

export function grid() {
  const rows = [];
  // Tenths avoid stepping with accumulated roundoff. Include the end control row.
  for (let i = 90; i < 175; i += 2)
    for (let j = 3051; j <= 3091; j += 2) {
      const u = i / 10,
        v = j / 10;
      const band = v > end ? "control" : inTrack(sportsPoint(u, v)) ? "track" : "outside";
      rows.push({ u, v, band });
    }
  return rows;
}

// The 0.12 m painted strips are narrower than the 0.2 m lattice.
// Use their fixed game centres as a second sample, never as measured positions.
export function lines() {
  return Array.from({ length: 6 }, (_, i) => (17630 - 1285 * (i + 1)) / 1000).flatMap((u) => [
    { u, v: 309.1, band: "paint" },
    { u: u - 0.08, v: 309.1, band: "beside" },
    { u: u + 0.08, v: 309.1, band: "beside" },
    { u, v: 309.5, band: "past" },
  ]);
}

export function summarize(rows) {
  const groups = {};
  for (const name of ["track", "outside", "control", "paint", "beside", "past"]) {
    const all = rows.filter((r) => r.band === name);
    if (!all.length || all.some((r) => ![r.foot, r.face, r.ground].every(Number.isFinite)))
      throw Error("Incomplete contacts for " + name);
    const gaps = all.map((r) => r.foot - r.face);
    groups[name] = {
      samples: all.length,
      above: gaps.filter((d) => d >= 0.04).length,
      below: gaps.filter((d) => d <= -0.04).length,
      rangeM: [Math.min(...gaps), Math.max(...gaps)],
      worst: all[gaps.indexOf(gaps.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)))],
    };
  }
  if (Object.values(groups).reduce((n, g) => n + g.samples, 0) !== rows.length)
    throw Error("Unknown band");
  return groups;
}

async function inspect(high) {
  const { campusScene } = await import("../../frontend-web-ux/tests/campus-fixture");
  const { staticRays } = await import("../../frontend-web-ux/tests/camera-occlusion");
  const { game, scene } = campusScene(high);
  const cast = staticRays(scene.children);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2.5);
  const rows = [...grid(), ...lines()].map(({ u, v, band }) => {
    const [x, z] = sportsPoint(u, v);
    const ground = terrainHeight(x, z);
    const foot = game.walks?.sample(x, z)?.y ?? ground;
    if (![foot, ground].every(Number.isFinite)) throw Error("Missing ground or support");
    ray.ray.origin.set(x, foot + 0.56, z);
    const face = cast(ray)[0]?.point.y;
    if (!Number.isFinite(face)) throw Error("Missing first hit");
    return { u, v, band, x, z, ground, foot, face };
  });
  const groups = summarize(rows);
  const outsideChecks = rows.filter(
    (p) => p.band === "control" && Math.abs(p.foot - p.face) >= 0.04,
  );
  for (const p of new Set([...Object.values(groups).map((g) => g.worst), ...outsideChecks])) {
    ray.ray.origin.set(p.x, p.foot + 0.56, p.z);
    const full = ray.intersectObjects(scene.children, true)[0]?.point.y;
    if (!Number.isFinite(full) || Math.abs(full - p.face) > 1e-5) throw Error("Full ray mismatch");
    game.reset();
    if (
      !game.walkTo({ x: p.x, z: p.z }, 0) ||
      Math.hypot(p.x - game.player.x, p.z - game.player.z) > 1e-6 ||
      Math.abs(game.height - p.foot) > 1e-6 ||
      !game.walkingOnGround ||
      game.footSupport?.floor ||
      game.underground ||
      game.onOverpass
    )
      throw Error("Check player placement at " + [p.u, p.v]);
  }
  return { high, groups, outsideChecks };
}

if (import.meta.main) {
  const bounds = bendExtent();
  const details = [await inspect(false), await inspect(true)];
  console.log(
    JSON.stringify(
      { frame: "SIM-1", unit: "game m", fieldMeasurement: false, bounds, details },
      null,
      2,
    ),
  );
  if (details.some((d) => Object.values(d.groups).some((g) => g.above + g.below)))
    process.exitCode = 1;
}
