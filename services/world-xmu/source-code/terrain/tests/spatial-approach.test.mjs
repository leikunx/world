import { expect, test } from "bun:test";
import { contact, inTrack, views } from "./spatial-approach-probe.mjs";
import spec from "../../../test/dataset/321-海韵北区田径场/07-测试用例/公寓坡口与场边宽阶.json";
import track from "../../../test/dataset/321-海韵北区田径场/地点.json";
import recreation from "../../../data/osm/recreation.json";
import osm from "../../../data/osm/siming.json";
import context from "../../../data/survey/spatial/haiyun-context.json";
import { sportsPoint, sportsLocal } from "../../frontend-web-ux/src/pages/home/sports-coordinates";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { trackSteps } from "../../frontend-web-ux/src/pages/home/track-approach";

const distance = ([x, z], [a, b]) => Math.hypot(x - a, z - b);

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
    const support = i === 4 ? trackSteps.top : terrainHeight(...c.xz);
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
