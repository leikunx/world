import { expect, test } from "bun:test";
import { groundProfile } from "../spatial/ground-profile.mjs";
import { approachProfile, contact, inTrack, views } from "./spatial-approach-probe.mjs";
import spec from "../../../test/dataset/321-海韵北区田径场/07-测试用例/公寓坡口与场边宽阶.json";
import track from "../../../test/dataset/321-海韵北区田径场/地点.json";
import recreation from "../../../data/osm/recreation.json";
import osm from "../../../data/osm/siming.json";
import context from "../../../data/survey/spatial/haiyun-context.json";
import { sportsPoint, sportsLocal } from "../../frontend-web-ux/src/pages/home/sports-coordinates";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { campusGame } from "../../frontend-web-ux/tests/campus-fixture";

const distance = ([x, z], [a, b]) => Math.hypot(x - a, z - b);

test("断面保留对角线拐点，折线反向后最陡升降互换", () => {
  const sample = (x, z) => Math.max(0, x + z - 1);
  const a = [0, 0.25],
    b = [1, 0.25];
  const f = groundProfile(a, b, sample, { cellM: 1 });
  const r = groundProfile(b, a, sample, { cellM: 1 });
  expect(f.count).toBe(3);
  expect(f.maxGrade).toEqual({ fromM: 0.75, toM: 1, grade: 1 });
  expect(r.minGrade).toEqual({ fromM: 0, toM: 0.25, grade: -1 });
  expect(f.deltaM).toBe(-r.deltaM);
  expect(f.maxResidualM).toBe(0);
  const coarse = groundProfile(a, b, sample, { stepM: 1 });
  expect(coarse.count).toBe(2);
  expect(coarse.maxResidualM).toBe(0.1875);
  expect(groundProfile(a, b, sample, { stepM: 0.3 }).end.xz).toEqual(b);
});

test("经过重复网格顶点时只计一次，沿格边和对角线也能反算", () => {
  const h = (x, z) => x - 2 * z;
  for (const [a, b, n] of [
    [[-1, -1], [1, 1], 5],
    [[-1, 1], [1, -1], 3],
    [[0, -1], [0, 1], 3],
    [[-1, 0], [1, 0], 3],
  ]) {
    for (const [p, q] of [
      [a, b],
      [b, a],
    ]) {
      const r = groundProfile(p, q, h, { cellM: 1 });
      expect(r.count).toBe(n);
      expect(r.deltaM).toBe(h(...q) - h(...p));
      expect(r.minGrade.grade).toBeCloseTo(r.maxGrade.grade, 10);
      expect(r.maxResidualM).toBeLessThan(1e-12);
    }
  }
});

test("断面不接收空坐标、缺值、退化区间或非法分辨率", () => {
  for (const [a, b, option] of [
    [[null, 0], [1, 0], { cellM: 1 }],
    [[0, 0], [0, 0], { cellM: 1 }],
    [[0, 0], [1, 0], { stepM: 0 }],
    [[0, 0], [1, 0], { cellM: Infinity }],
    [[0, 0], [1, 0], { stepM: 1e-9 }],
  ])
    expect(() => groundProfile(a, b, () => 0, option)).toThrow();
  expect(() => groundProfile([0, 0], [1, 0], (x) => (x === 0.5 ? null : 0), { stepM: 1 })).toThrow(
    "Missing",
  );
});

test("在同一条完整投影路段比较两种间隔和三角面，避免把裁切点当作同位", () => {
  const { way, nodes, fullCutXZ, gameCutXZ, clipOffsetM, current } = approachProfile();
  expect(way).toBe(479151598);
  expect(nodes).toEqual([4723005358, 4723005357]);
  expect(gameCutXZ[0]).toBe(fullCutXZ[0]);
  expect(clipOffsetM).toBeCloseTo(0.0445783, 6);
  const [mesh, regular, fine] = current;
  expect(mesh.end.xz).toEqual(context.junction.fullXZ);
  expect(mesh.end.y).toBeLessThan(mesh.start.y);
  expect(mesh.maxResidualM).toBeLessThan(1e-7);
  expect(regular.spacingM).toBe(1);
  expect(fine.spacingM).toBe(0.2);
  for (const profile of [regular, fine]) {
    expect(profile.count).toBe(Math.ceil(mesh.lengthM / profile.spacingM) + 1);
    expect(profile.deltaM).toBe(mesh.deltaM);
    expect(profile.minGrade.grade).toBeGreaterThanOrEqual(mesh.minGrade.grade - 1e-9);
  }
});

test("运动场局部轴与运动地块方向相符，站位和目标都可以反算", () => {
  const [a, b, , , o] = recreation.sports_centre.w1587334089.outer[0];
  const scale = distance(a, b);
  const dx = (b[0] - a[0]) / scale,
    dz = (b[1] - a[1]) / scale;
  const coordinates = [
    spec.起点,
    ...spec.经由,
    spec.终点,
    ...spec.取景.机位.flatMap((c) => [c.站位, c.看向]),
  ];
  for (const [u, v] of coordinates) {
    const point = sportsPoint(u, v);
    const independent = [o[0] + dz * u + dx * v, o[1] - dx * u + dz * v];
    expect(distance(point, independent)).toBeLessThan(1e-9);
    expect(distance(sportsLocal(...point), [u, v])).toBeLessThan(1e-9);
  }
});

test("五机位与 321 测试记录同向，眼高从脚下平面起算", () => {
  const list = views();
  expect(list).toHaveLength(5);
  for (const [i, c] of list.entries()) {
    const item = spec.取景.机位[i];
    expect(c.id).toEqual(i + 1);
    expect(c.eyeOffset).toBeLessThan(1e-9);
    expect(c.lookOffset).toBeLessThan(1e-9);
    expect(c.fov).toBe(spec.取景.垂直视野度);
    expect(c.xz).toEqual(sportsPoint(...item.站位));
    expect(c.lookXZ).toEqual(sportsPoint(...item.看向));
    // The fifth camera stands on the landing deck above the underlying terrain.
    const support = i === 4 ? campusGame(false).walks.sample(...c.xz).y : terrainHeight(...c.xz);
    expect(c.eyeY - support).toBeCloseTo(spec.取景.眼高米, 8);
  }
  expect(list[0].uv).toEqual(spec.起点);
  expect(list[0].bearing).toBeLessThan(90);
  expect(list[4].bearing).toBeGreaterThan(180);
  expect(list[4].bearing).toBeLessThan(270);
});

test("经过原件路口附近再到红道，图签位于内场", () => {
  const approach = context.junction.ways[0];
  const path = osm.roads.find(([way]) => way === approach.way)[3];
  const [bend, junction] = spec.经由.map((uv) => sportsPoint(...uv));
  expect(distance(bend, path[approach.rawNodes.indexOf(4723005358)])).toBeCloseTo(0.0029, 4);
  expect(distance(junction, context.junction.fullXZ)).toBeCloseTo(0.0119, 4);
  expect(inTrack(junction)).toBe(false);
  expect(inTrack(sportsPoint(...spec.终点))).toBe(true);
  expect(inTrack(track.目录入口[0].步行入口)).toBe(true);
  expect(inTrack([track.位置[0], track.位置[2]])).toBe(false);
});

test("压顶缝、凸起标线、缺失命中和真正零高程不混淆", () => {
  expect(contact(2, 2.2, 2.132)).toEqual({ ground: 2, support: 2.2, hit: 2.132, gap: 0.068 });
  expect(contact(2, null, 2.055).gap).toBe(-0.055);
  expect(contact(-0.4, 0, 0).support).toBe(0);
  expect(() => contact(2, 2.2, undefined)).toThrow("Missing contact");
  expect(() => contact(2, NaN, 2)).toThrow();
  expect(() => contact(Infinity, 0, 0)).toThrow();
});
