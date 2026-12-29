import { expect, test } from "bun:test";
import data from "../../../data/survey/spatial/streets.json";
import source from "../../../data/osm/raw/source.json";
import survey from "../../frontend-web-ux/src/pages/home/siming.json";
import { map, distanceToSegment } from "../../frontend-web-ux/src/pages/home/geography";
import { network } from "../../frontend-web-ux/src/pages/home/transit-path";
import { waitingPoint } from "../../frontend-web-ux/src/pages/home/transit-platform";
import { gates } from "../../frontend-web-ux/src/pages/home/gates";
import { gatePaths } from "../../frontend-web-ux/src/pages/home/gate-paving";
import { westVillageCrossings } from "../../frontend-web-ux/src/pages/home/west-village-pedestrian";

const selected = new Set(data.roads.map((r) => r.way));
const roads = map.roads.filter(([id]) => selected.has(id));
const lineOf = (way) => roads.find(([id]) => id === way)[3];
const pointOf = (node) => data.anchors.find((a) => a.node === node).xz;

const sub = ([x, z], [a, b]) => [x - a, z - b];
const cross = ([x, z], [a, b]) => x * b - z * a;
const dist = (a, b) => Math.hypot(...sub(a, b));
const two = ([x, z]) => [+x.toFixed(2), +z.toFixed(2)];
const len = (line) => line.slice(1).reduce((n, p, i) => n + dist(line[i], p), 0);

function intersections([a, b], roads) {
  const r = sub(b, a);
  const hits = [];
  for (const [way, , , line] of roads) {
    for (let i = 1; i < line.length; i++) {
      const c = line[i - 1],
        s = sub(line[i], c);
      const div = cross(r, s);
      if (!div) continue;
      const t = cross(sub(c, a), s) / div,
        u = cross(sub(c, a), r) / div;
      if (Math.min(t, u) < -1e-9 || Math.max(t, u) > 1 + 1e-9) continue;
      hits.push([t, way, ...two([a[0] + t * r[0], a[1] + t * r[1]])]);
    }
  }
  return hits.sort((a, b) => a[0] - b[0]).map(([, way, x, z]) => [way, x, z]);
}

test("原始快照与 SIM-1 同源，量化坐标不能冒充实地精度", async () => {
  const raw = await Bun.file(
    new URL("../../../data/osm/raw/siming.osm", import.meta.url),
  ).arrayBuffer();
  expect(new Bun.CryptoHasher("sha256").update(raw).digest("hex")).toBe(data.source.sha256);
  expect(data.source).toEqual({
    raw: "data/osm/raw/siming.osm",
    sha256: source.sha256,
    license: source.license,
    licenseURL: source.licenseURL,
    retrievedAtUTC: source.retrievedAtUTC,
  });
  expect(data.projection).toEqual({
    id: "SIM-1",
    lonLatOrigin: survey.origin,
    scale: survey.scale,
    unit: "m",
    axes: ["east", "up", "south"],
    offsetFilter: { maxX: 1310, minZ: -982 },
  });
  expect(data.field).toEqual({
    surveyed: false,
    horizontalErrorM: null,
    verticalErrorM: null,
    elevationM: null,
    crossingEndpoints: null,
  });
  expect(new Set(data.anchors.map((a) => a.node)).size).toBe(28);
  expect(data.anchors).toHaveLength(28);
  for (const { lonLat, xz, roads: ids } of data.anchors) {
    expect(two(lonLat.map((v, i) => (v - survey.origin[i]) * survey.scale[i]))).toEqual(xz);
    expect(ids.every((i) => selected.has(i))).toBe(true);
  }
});

test("精简表和装配结果按同 ID 复算，裁掉的点不参与偏差", () => {
  expect(roads).toHaveLength(24);
  expect(data.roads).toHaveLength(24);
  expect(selected.size).toBe(24);
  for (const d of data.roads) {
    const road = roads.find(([id]) => id === d.way);
    expect(road).toEqual(survey.roads.find(([id]) => id === d.way));
    const [, width, layer, path] = road;
    expect([width, layer, path.length, +len(path).toFixed(2)]).toEqual([
      d.gameWidthM,
      d.gameLayer,
      d.gameVertexCount,
      d.gameLengthM,
    ]);
  }
  expect(data.roads.reduce((sum, r) => sum + r.excludedNodes, 0)).toBe(48);
  expect(data.roads.reduce((sum, r) => sum + r.nodeCount - r.excludedNodes, 0)).toBe(194);
});

test("群贤门、公寓西门和公寓主门按门中核对，门轴接道点与垂足不同", () => {
  expect(data.gameGates.map((g) => g.id)).toEqual(["qunxian", "apartments", "apartments-west"]);
  for (const { id, xz, yawRad, widthM } of data.gameGates) {
    const g = gates.find((item) => item.id === id);
    expect([g.x, g.z, g.yaw, g.width]).toEqual([...xz, yawRad, widthM]);
  }
  const { gatePath, joinXZ, way } = data.mainGateApproach;
  const p = gatePaths.find(([id]) => id === gatePath)[3][0];
  const { xz, yawRad } = data.gameGates.find((g) => g.id === "apartments");
  expect(two(p)).toEqual(joinXZ);
  expect(cross(sub(p, xz), [Math.sin(yawRad), Math.cos(yawRad)])).toBeCloseTo(0, 8);
  const line = lineOf(way);
  expect(distanceToSegment(...p, line[3], line[4])).toBeLessThan(0.001);
  const nearest = distanceToSegment(...xz, line[3], line[4]);
  expect(nearest).toBeCloseTo(10.46, 2);
  expect(dist(xz, p)).toBeGreaterThan(nearest + 0.4);
});

test("过街段的 8 个中线交点按行走方向排列，隔栏风险另列", () => {
  expect(data.gameCrossings.map((c) => c.status)).toEqual([
    "unconfirmed",
    "dividerRisk",
    "visibleTypeOnly",
    "unconfirmed",
  ]);
  expect(westVillageCrossings.map((s) => s.map(two))).toEqual(
    data.gameCrossings.map((c) => c.segment),
  );
  for (const [i, segment] of westVillageCrossings.entries()) {
    expect(intersections(segment, roads)).toEqual(data.gameCrossings[i].intersections);
  }
});

test("猫街折角与西支口可区分，支路在游戏长段内相交", () => {
  expect(dist(pointOf(1941112395), pointOf(8462689491))).toBeCloseTo(2.48, 2);
  expect(intersections(lineOf(911412181), roads)).toEqual([[183695163, -1354.94, -543.1]]);
  expect(lineOf(183695163)).not.toContainEqual(lineOf(911412181)[0]);
});

test("东支原节点被抽稀，最近顶点不能代替最近线段", () => {
  const service = lineOf(1585404114).at(-1),
    main = lineOf(127162568);
  expect(data.anchors.find((a) => a.node === 14423213579).roads).toEqual([127162568, 1585404114]);
  expect(Math.min(...main.map((p) => dist(p, service)))).toBeGreaterThan(43);
  expect(distanceToSegment(...service, main[1], main[2])).toBeCloseTo(0.023, 3);
});

test("主门外南行里程和四臂出向独立复算，不能倒置左右", () => {
  const { node, gameXZ, arms } = data.apartmentJunction;
  expect(arms.map((a) => a.way).sort((a, b) => a - b)).toEqual(
    data.anchors.find((a) => a.node === node).roads,
  );
  for (const { way, headingDeg } of arms) {
    const line = lineOf(way);
    const [a, b] = dist(line[0], gameXZ) === 0 ? line : line.slice().reverse();
    expect(a).toEqual(gameXZ);
    expect(((Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI + 360) % 360).toBeCloseTo(
      headingDeg,
      2,
    );
  }
  const route = data.mainGateApproach;
  const segment = lineOf(route.way).slice(0, 4).reverse();
  expect(segment.slice(0, 2)).toEqual(route.firstLeg);
  expect(route.toNode).toBe(node);
  expect(dist(segment[0], pointOf(route.fromNode))).toBeLessThan(0.08);
  expect(segment.at(-1)).toEqual(gameXZ);
  expect(len(segment)).toBeCloseTo(route.gameLengthM, 2);
  const [a, b] = segment,
    gate = data.gameGates.find((g) => g.id === "apartments");
  expect(cross(sub(b, a), sub(gate.xz, a))).toBeGreaterThan(0);
});

test("过街标签、穿框路径和信号节点分别复查", () => {
  const { snapshotTags, markingsYes, windows, nearestTaggedNodes } = data.crossingAudit;
  expect(snapshotTags).toEqual({ node: 41, way: 3, relation: 0 });
  expect(markingsYes).toBe(38);
  for (const win of Object.values(windows)) {
    expect(win.crossingNodes).toEqual([]);
    expect(win.crossingWays).toEqual([]);
  }
  expect(windows.west.onlySegment).toEqual([1459712637]);
  expect(windows.west.signals).toHaveLength(3);
  expect(windows.apartments.signals).toEqual([]);
  for (const {
    xz: [x, z],
    roads: ids,
  } of windows.west.signals) {
    for (const way of ids) {
      const path = map.roads.find(([id]) => id === way)[3];
      const gap = Math.min(...path.slice(1).map((b, i) => distanceToSegment(x, z, path[i], b)));
      expect(gap).toBeLessThan(0.08);
    }
  }
  for (const { fromNode, toNode, roads: ids } of nearestTaggedNodes) {
    expect(pointOf(fromNode)).toBeDefined();
    expect(data.anchors.some((a) => a.node === toNode)).toBe(false);
    expect(ids.every((id) => !selected.has(id))).toBe(true);
  }
});

test("车站设施与两处候车点分开，名义道路边缘不作安全净空", () => {
  const { stops } = network();
  const four = (n) => +n.toFixed(4);
  expect(data.version).toBe("1.2.0");
  expect(data.gameStops.map((s) => s.id)).toEqual(["west", "westBack", "flats", "student"]);
  for (const { id, way, centreXZ, candidates } of data.gameStops) {
    const stop = stops.get(id);
    expect([four(stop.x), four(stop.z)]).toEqual(centreXZ);
    expect(candidates.map((p) => p.side)).toEqual([1, -1]);
    const [, width, , line] = roads.find((r) => r[0] === way);
    for (const c of candidates) {
      const {
        point: { x, z },
      } = waitingPoint(stop, c.side);
      const offset = Math.min(...line.slice(1).map((b, i) => distanceToSegment(x, z, line[i], b)));
      expect([four(x), four(z)]).toEqual(c.xz);
      expect(four(offset - width / 2)).toBe(c.fromNominalEdgeM);
    }
  }
});

test("图面交点保留对应道路和计距方向，跨版本相交不能当作现场开口", () => {
  for (const d of data.parcelContacts) {
    const a = data.anchors.find((row) => row.node === d.fromNode);
    expect(a.roads).toContain(d.way);
    const path = lineOf(d.way);
    const points = dist(a.xz, path[0]) < dist(a.xz, path.at(-1)) ? path : path.slice().reverse();
    expect(dist(a.xz, points[0])).toBeLessThan(0.08);
    for (const hit of [...d.frontHits, ...d.roundedHits]) {
      let s = 0,
        projected;
      for (let i = 1; i < points.length; i++) {
        const p = points[i - 1],
          q = points[i],
          length = dist(p, q);
        if (hit.alongM <= s + length) {
          const t = (hit.alongM - s) / length;
          projected = p.map((v, k) => v + t * (q[k] - v));
          break;
        }
        s += length;
      }
      expect(projected).toBeDefined();
      // XZ is displayed to 0.01 m, stationing to 0.001 m.
      expect(dist(projected, hit.xz)).toBeLessThan(0.008);
    }
  }
});
