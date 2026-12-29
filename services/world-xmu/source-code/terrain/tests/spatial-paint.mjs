// Read triangles emitted by streetFurniture in memory. No camera or field dimensions assumed.
import { Color, Scene, Raycaster, Vector3 } from "three";
import { Campus } from "../../frontend-web-ux/src/pages/home/campus";
import { Game } from "../../frontend-web-ux/src/pages/home/game";
import { streetFurniture } from "../../frontend-web-ux/src/pages/home/street-furniture";
import { marketRoad, westRoad } from "../../frontend-web-ux/src/pages/home/street-plan";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { map } from "../../frontend-web-ux/src/pages/home/geography";

const paint = "#f2efe0";
const sites = [
  { way: 183695165, node: 5327961289, line: westRoad, colors: ["#b4a38f"] },
  { way: 127162568, node: 1408154386, line: marketRoad, colors: ["#789e94", "#82a299"] },
];
const rgb = (hex) =>
  new Color(hex)
    .toArray()
    .map((c) => Math.round(c * 255))
    .join();
const tolerance = 0.0002; // Float32 vertex coordinates around X = ±1200.

export function intervals(triangles, at) {
  const slices = [];
  for (const t of triangles) {
    const hits = [];
    for (let i = 0; i < 3; i++) {
      const [u, v] = t[i],
        [s, q] = t[(i + 1) % 3];
      if (u === at) hits.push(v);
      if ((u - at) * (s - at) < 0) hits.push(v + ((at - u) * (q - v)) / (s - u));
    }
    if (hits.length > 1) slices.push([Math.min(...hits), Math.max(...hits)]);
  }
  const merged = [];
  for (const [l, r] of slices.sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && l <= last[1] + tolerance) last[1] = Math.max(last[1], r);
    else merged.push([l, r]);
  }
  return merged;
}

function measure(scene, game, { way, node, line, colors }) {
  const [[x, z], [a, b]] = line,
    len = Math.hypot(a - x, b - z);
  const dx = (a - x) / len,
    dz = (b - z) / len;
  const world = (u, v) => [x + dx * u - dz * v, z + dz * u + dx * v];
  const [, width, layer] = map.roads.find(([id]) => id === way);
  const marks = [],
    paving = [];
  const surfaces = new Set(colors.map(rgb)),
    target = rgb(paint);
  for (const mesh of scene.children) {
    if (!mesh.userData.ground) continue;
    const { position: p, color: c } = mesh.geometry.attributes;
    const idx = mesh.geometry.index.array;
    const tint = (j) => [c.array[3 * j], c.array[3 * j + 1], c.array[3 * j + 2]].join();
    const local = (j) => {
      const u = p.getX(j) - x,
        v = p.getZ(j) - z;
      return [dx * u + dz * v, dx * v - dz * u];
    };
    for (let i = 0; i < idx.length; i += 3) {
      const key = tint(idx[i]);
      if (key !== target && !surfaces.has(key)) continue;
      const ids = [idx[i], idx[i + 1], idx[i + 2]];
      if (ids.some((j) => tint(j) !== key)) throw Error("Mixed marking color");
      const face = ids.map(local);
      if (face.every(([u, v]) => u >= 0 && u <= len && Math.abs(v) < 12))
        (key === target ? marks : paving).push(face);
    }
  }
  if (!marks.length) throw Error("Missing paint at w" + way);
  const stations = marks.flat().map((p) => p[0]);
  const start = Math.min(...stations),
    end = Math.max(...stations),
    at = (start + end) / 2;
  const stripes = intervals(marks, at),
    walks = intervals(paving, at);
  if (stripes.length < 2 || walks.length !== 2 || walks[0][1] >= 0 || walks[1][0] <= 0)
    throw Error("Ambiguous paint or pavement at w" + way);
  const edges = [stripes[0][0], stripes.at(-1)[1]];
  const pavement = [walks[0][1], walks[1][0]];
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  let maxErrorM = 0;
  for (const [l, r] of stripes) {
    for (const u of [at - 1, at, at + 1]) {
      const [x, z] = world(u, (l + r) / 2);
      ray.ray.origin.set(x, terrainHeight(x, z) + 0.5, z);
      const hit = ray.intersectObjects(scene.children, false)[0];
      const support = game.pavementHeight(x, z);
      if (!Number.isFinite(hit?.point.y) || !Number.isFinite(support))
        throw Error("Missing stripe support at w" + way);
      maxErrorM = Math.max(maxErrorM, Math.abs(hit.point.y - support));
    }
  }
  return {
    way,
    node,
    layer,
    stationM: at,
    alongM: end - start,
    centerXZ: world(at, 0),
    lateralM: stripes,
    paintXZ: edges.map((v) => world(at, v)),
    pavementXZ: pavement.map((v) => world(at, v)),
    toRoadEdgeM: edges.map((v) => width / 2 - Math.abs(v)),
    toPavementM: edges.map((v, i) => Math.abs(pavement[i]) - Math.abs(v)),
    samples: 3 * stripes.length,
    maxErrorM,
  };
}

export function inspectPaint(high) {
  const game = new Game(),
    scene = new Scene();
  streetFurniture(new Campus(scene, game, high));
  scene.updateMatrixWorld(true);
  return sites.map((s) => measure(scene, game, s));
}

if (import.meta.main) {
  const details = [false, true].map((high) => ({ high, sites: inspectPaint(high) }));
  console.log(
    JSON.stringify({ frame: "SIM-1", unit: "game m", fieldVerified: false, details }, null, 2),
  );
  if (details.some((d) => d.sites.some((s) => s.maxErrorM > 0.0001))) process.exitCode = 1;
}
