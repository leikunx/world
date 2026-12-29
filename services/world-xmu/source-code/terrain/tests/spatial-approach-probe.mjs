// Offline comparison of scene contacts, guide cameras and the frozen 321 test positions.
// No saves, game configuration changes or surface generation.
import { Raycaster, Vector3 } from "three";
import dossier from "../../../test/dataset/321-海韵北区田径场/07-测试用例/公寓坡口与场边宽阶.json";
import recreation from "../../../data/osm/recreation.json";
import { inside } from "../../frontend-web-ux/src/pages/home/geography";
import { sportsPoint, sportsLocal } from "../../frontend-web-ux/src/pages/home/sports-coordinates";
import { haiyunApproach } from "../../frontend-web-ux/src/pages/home/haiyun-tour";
import { grid, gridHeight, road, terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { sportsEdgeStep } from "../../frontend-web-ux/src/pages/home/sports-edge";
import { groundProfile } from "../spatial/ground-profile.mjs";
import context from "../../../data/survey/spatial/haiyun-context.json";
import osm from "../../../data/osm/siming.json";

const decimals = (v) => +v.toFixed(6);
const track = recreation.track.r20294581;

export function contact(ground, support, hit) {
  const y = support ?? ground;
  if (![ground, y, hit].every(Number.isFinite))
    throw new Error("Missing contact or non-finite height");
  return {
    ground: decimals(ground),
    support: decimals(y),
    hit: decimals(hit),
    gap: decimals(y - hit),
  };
}

export function views() {
  if (haiyunApproach.views.length !== dossier.取景.机位.length)
    throw new Error("Camera inventory changed");
  return dossier.取景.机位.map(({ 编号, 站位, 看向 }, i) => {
    const [x, y, z, a, b, c, fov] = haiyunApproach.views[i];
    const [u, v] = sportsPoint(...站位),
      [s, t] = sportsPoint(...看向);
    return {
      id: 编号,
      uv: 站位,
      xz: [x, z],
      eyeY: y,
      lookXZ: [a, c],
      lookY: b,
      fov,
      eyeOffset: Math.hypot(x - u, z - v),
      lookOffset: Math.hypot(a - s, c - t),
      bearing: ((Math.atan2(a - x, z - c) * 180) / Math.PI + 360) % 360,
    };
  });
}

export function inTrack([x, z]) {
  return inside(track.outer[0], x, z) && !inside(track.inner[0], x, z);
}

// Follow the final segment of the full exported road, from the X cut to the junction.
// The clipped client line and the full export round their vertices independently.
export function approachProfile() {
  const ref = context.junction.ways.find((v) => v.way === 479151598);
  const full = osm.roads.find(([id]) => id === ref.way)[3];
  const a = full.at(-2),
    b = full.at(-1);
  const [x, z] = road(ref.way).at(-1);
  const t = (x - a[0]) / (b[0] - a[0]);
  if (
    !(t > 0 && t < 1) ||
    ref.rawNodes.at(-1) !== context.junction.node ||
    b[0] !== context.junction.fullXZ[0] ||
    b[1] !== context.junction.fullXZ[1]
  )
    throw Error("Recheck the road cut and endpoint");
  if (![grid.x, grid.z, grid.step].every((n) => Number.isInteger(n / sportsEdgeStep)))
    throw Error("Grid no longer aligns with the edge mesh");
  const cut = [x, a[1] + t * (b[1] - a[1])];
  return {
    way: ref.way,
    nodes: ref.rawNodes.slice(-2),
    gameCutXZ: [x, z],
    fullCutXZ: cut,
    clipOffsetM: Math.abs(cut[1] - z),
    baseGridY: [gridHeight(...cut), gridHeight(...b)],
    current: [{ cellM: sportsEdgeStep }, { stepM: 1 }, { stepM: 0.2 }].map((sampling) =>
      groundProfile(cut, b, terrainHeight, sampling),
    ),
  };
}

function foot(game, x, z) {
  return game.walks?.sample(x, z)?.y ?? terrainHeight(x, z);
}

// One tick is 1/60 s. Index the nearest actual tick, even if a speed change misses the seam.
function traverse(game, u, v, sign) {
  const [x, z] = sportsPoint(u, v - sign * 0.5075);
  const [bx, bz] = sportsPoint(u, v + sign * 0.5075);
  if (!game.walkTo({ x, z }, 0)) throw new Error("Start was rejected");
  const count = game.relocations;
  let previous = game.height,
    maxDelta = 0,
    closest = Infinity,
    nearestFrame = null;
  let startV,
    endV,
    offGround = false;
  for (let i = 0; i <= 120; i++) {
    const [ax, az] = sportsLocal(game.player.x, game.player.z);
    startV ??= az;
    endV = az;
    if (!game.walkingOnGround || game.underground || game.onOverpass || game.footSupport?.floor)
      offGround = true;
    const d = Math.hypot(ax - u, az - v);
    if (d < closest) {
      closest = d;
      nearestFrame = i;
    }
    maxDelta = Math.max(maxDelta, Math.abs(game.height - previous));
    previous = game.height;
    if ((az - v) * sign > 0.34 || i === 120) break;
    const dx = bx - game.player.x,
      dz = game.player.z - bz;
    const scale = Math.max(0.45, Math.hypot(dx, dz));
    game.tick(1 / 60, dx / scale, dz / scale, false, false);
  }
  return {
    sign,
    crossed: (startV - v) * sign < 0 && (endV - v) * sign > 0.34,
    nearestFrame,
    closest: decimals(closest),
    maxDelta: decimals(maxDelta),
    relocations: game.relocations - count,
    offGround,
  };
}

async function probe(high) {
  const { campusScene } = await import("../../frontend-web-ux/tests/campus-fixture");
  const { staticRays } = await import("../../frontend-web-ux/tests/camera-occlusion");
  const { game, scene } = campusScene(high);
  const cast = staticRays(scene.children);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2.5);
  const cameras = views().map(({ id, eyeY, xz, eyeOffset, lookOffset, bearing, fov }) => {
    const y = foot(game, ...xz);
    return {
      id,
      xz: xz.map(decimals),
      support: decimals(y),
      eye: decimals(eyeY - y),
      eyeOffset: decimals(eyeOffset),
      lookOffset: decimals(lookOffset),
      bearing: decimals(bearing),
      fov,
    };
  });
  const point = (u, v) => {
    const [x, z] = sportsPoint(u, v);
    const y = foot(game, x, z);
    ray.ray.origin.set(x, y + 0.56, z);
    const hit = ray.intersectObjects(scene.children, true)[0]?.point.y;
    const quick = cast(ray).sort((a, b) => a.distance - b.distance)[0]?.point.y;
    if (!Number.isFinite(quick) || !Number.isFinite(hit) || Math.abs(quick - hit) > 1e-5)
      throw new Error("Ray mismatch at " + [u, v]);
    const placed = game.walkTo({ x, z }, 0);
    const drift = placed ? Math.hypot(x - game.player.x, z - game.player.z) : null;
    return {
      u,
      v: decimals(v),
      ...contact(terrainHeight(x, z), y, hit),
      playerY: placed ? decimals(game.height) : null,
      drift: drift === null ? null : decimals(drift),
      inTrack: inTrack([x, z]),
    };
  };
  // Historic test stations. Keep them fixed when comparing revisions.
  const seams = [
    [4.39, 290],
    [5.07, 290],
    [5.75, 290],
    [5.75, 291],
    [5.75, 271],
    [5.07, 278],
  ];
  const checks = seams.map(([u, v]) => ({
    centre: point(u, v),
    adjacents: [point(u, v - 0.003), point(u, v + 0.003)],
    crossings: [traverse(game, u, v, 1), traverse(game, u, v, -1)],
  }));
  const controls = [
    [5.75, 290.4],
    [13.5, 290.4],
    [13.5, 308.8],
    [10, 286.6],
  ].map(([u, v]) => point(u, v));
  return { high, cameras, checks, controls };
}

if (import.meta.main) {
  const result = {
    frame: "SIM-1",
    unit: "game m",
    fieldMeasurement: false,
    roadProfile: approachProfile(),
    details: [await probe(false), await probe(true)],
  };
  console.log(JSON.stringify(result, null, 2));
}
