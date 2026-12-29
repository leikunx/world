import { expect, test } from "bun:test";
import context from "../../../data/survey/spatial/haiyun-context.json";
import route from "../../../data/survey/spatial/haiyun-track.json";
import recreation from "../../../data/osm/recreation.json";
import full from "../../../data/osm/siming.json";
import track from "../../../test/dataset/321-海韵北区田径场/地点.json";
import hall from "../../../test/dataset/099-曾厝垵学生公寓2期食堂/地点.json";
import dorm from "../../../test/dataset/306-海韵学生公寓9号楼/地点.json";
import surroundings from "../../../test/dataset/306-海韵学生公寓9号楼/04-周边环境/相邻地点.json";
import section from "../../../test/dataset/321-海韵北区田径场/03-建筑结构/公寓坡口与场边宽阶.json";
import { haiyunDiningTarget } from "../../frontend-web-ux/src/pages/home/haiyun-dining-address";
import map from "../../frontend-web-ux/src/pages/home/siming.json";

const { junction, inventory, gameView: view } = context;
const xz = ({ 位置: [x, , z] }) => [x, z];
const walk = (record) => record.目录入口[0].步行入口;
const path = (table, way) => table.roads.find(([i]) => i === way)[3];
const side = ([x, z], [u, v], [a, b]) => (u - x) * (b - z) - (v - z) * (a - x);

test("田径场原件索引单独存放，局部可见层数不能填成实测", () => {
  expect(context.frame).toBe(route.frame.id);
  expect(context.role).toBe("mapReference");
  expect(context.field.surveyed).toBe(false);
  expect(
    Object.entries(context.field)
      .filter(([k]) => k !== "surveyed")
      .every(([, v]) => v === null),
  ).toBe(true);
  expect(section.实测.总级数).toBeNull();
  expect(route.mode).toBe("evidence");
  expect(route.requirement.toPlace).toBe(track.编号);
  expect(route.nodes.every((n) => n.xyz === null)).toBe(true);
  expect(inventory.tracks.filter((t) => t.inside > 0).map((t) => t.relation)).toEqual([
    inventory.selectedRelation,
  ]);
  expect(inventory.outerOutside.map((p) => p.node).sort()).toEqual([13624447833, 13624447834]);
});

test("从场边朝公寓回看，篮球场相对内场的侧别稳定，外圈的投影会重叠", () => {
  const r = context.aerialCheck;
  expect(r.cameraPose).toBeNull();
  expect(r.grade).toBe("D");
  const ids = junction.ways[0].rawNodes.toReversed();
  const toward = path(full, r.axisWay).toReversed();
  const court = recreation.pitch["w" + r.basketball].outer[0];
  const soccer = recreation.pitch["w" + r.infield].outer[0];
  const outer = recreation.track["r" + inventory.selectedRelation].outer[0];
  expect(r.directions).toHaveLength(toward.length - 1);
  for (const [i, row] of r.directions.entries()) {
    expect(row.towardHousing).toEqual(ids.slice(i, i + 2));
    const a = toward[i],
      b = toward[i + 1];
    const axis = (p) => side(a, b, p) / Math.hypot(b[0] - a[0], b[1] - a[1]);
    const edge = Math.min(...court.map(axis));
    for (const [line, raw] of [
      [soccer, row.courtMinusInfieldM],
      [outer, row.courtMinusOuterM],
    ]) {
      const gap = edge - Math.max(...line.map(axis));
      expect(Math.sign(gap)).toBe(Math.sign(raw));
      expect(Math.abs(gap - raw)).toBeLessThan(0.13);
    }
    expect(row.courtMinusInfieldM).toBeGreaterThan(0);
    expect(row.courtMinusOuterM > 0).toBe(i === 0);
  }
});

test("两条原件道路共用路口，游戏裁口的最短平距不代表连接长度", () => {
  const { ways, fullXZ, gameGapM } = junction;
  const [approach, edge] = ways.map((w) => path(map, w.way));
  for (const w of ways) {
    expect(path(full, w.way)[w.rawNodes.indexOf(junction.node)]).toEqual(fullXZ);
    expect(path(map, w.way)).not.toContainEqual(fullXZ);
    expect(path(map, w.way)).toContainEqual(w.gameCutXZ);
  }
  expect(approach.at(-1)[0]).toBe(edge[0][0]);
  expect(Math.min(...approach.map((p) => p[1])) - Math.max(...edge.map((p) => p[1]))).toBe(
    gameGapM,
  );
  expect(gameGapM).toBe(59);
});

test("从公寓方向看，两种中线都能分开宿舍和餐厅，回看左右翻转", () => {
  const wings = surroundings.可见环境.find((p) => p.属性 === "关联住宅及围墙").值;
  expect(wings.map((w) => w.id)).toEqual(["S09A", "S09B"]);
  const left = [...wings.map((w) => [w.x, w.z]), walk(dorm)];
  // Use the door for the whole-road side check. The extension of the far
  // bend crosses behind the lookup point, outside that finite road segment.
  const right = [xz(hall), walk(hall), view.lookXZ];
  for (const table of [full, map]) {
    const p = path(table, junction.ways[0].way);
    for (let j = 1; j < p.length; j++) {
      const a = p[j - 1],
        b = p[j];
      expect(left.every((t) => side(a, b, t) < 0 && side(b, a, t) > 0)).toBe(true);
      expect(right.every((t) => side(a, b, t) > 0 && side(b, a, t) < 0)).toBe(true);
    }
  }
});

test("旧南门反例中，最近的另一条路把两组参照都放在左边", () => {
  const { approaches, marks } = context.sideCheck;
  const wings = surroundings.可见环境.find((p) => p.属性 === "关联住宅及围墙").值;
  const points = {
    S09A: [wings[0].x, wings[0].z],
    S09B: [wings[1].x, wings[1].z],
    dormWalk: walk(dorm),
    hallLabel: xz(hall),
    hallWalk: walk(hall),
    rejectedSouthWalk: context.sideCheck.rejectedSouthWalkXZ,
  };
  expect(marks).toEqual(Object.keys(points));
  expect(approaches.map((a) => a.join)).toEqual([junction.node, 4723005352]);
  for (const [index, road] of approaches.entries()) {
    const original = path(full, road.way).slice(0, road.towardEdge.length);
    const join = junction.ways[1].rawNodes.indexOf(road.join);
    expect(join).toBeGreaterThanOrEqual(0);
    expect(original.at(-1)).toEqual(path(full, junction.ways[1].way)[join]);
    // A cropped tail can leave the nearest point at the clip. Compare sides only.
    for (const line of [original, path(map, road.way)]) {
      for (const [i, key] of marks.entries()) {
        const point = points[key];
        const sign = index === 1 || i < 3 ? -1 : 1;
        expect(Math.sign(road.signedDistanceM[i])).toBe(sign);
        for (let j = 1; j < line.length; j++) {
          expect(Math.sign(side(line[j - 1], line[j], point))).toBe(sign);
          expect(Math.sign(side(line[j], line[j - 1], point))).toBe(-sign);
        }
      }
    }
  }
  const rejected = marks.indexOf("rejectedSouthWalk");
  expect(Math.abs(approaches[1].signedDistanceM[rejected])).toBeLessThan(
    Math.abs(approaches[0].signedDistanceM[rejected]),
  );
});

test("面对第二餐厅和面对运动场是两种视向，不能按图签设置实拍转角", () => {
  const target = haiyunDiningTarget(view.target);
  expect(view.place).toBe(hall.编号);
  expect(view.viewedPlace).toBe(track.编号);
  expect(view.walkXZ).toEqual([target.x, target.z]);
  expect(view.lookXZ).toEqual([target.entrance.x, target.entrance.z]);
  expect(view.testWalkXZ).toEqual(walk(hall));
  // Resolve the retained lookup offset against the mapped frontage, in SIM-1.
  const [a, b] = path(map, junction.ways[0].way);
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const lookupZ = xz(hall)[1] - (20.91 * dx) / Math.hypot(dx, dz);
  expect(view.walkXZ[1] - view.testWalkXZ[1]).toBeCloseTo(lookupZ - walk(hall)[1], 8);
  function angle([x, z]) {
    const [ax, az] = view.walkXZ,
      [bx, bz] = view.lookXZ;
    const forward = (x - ax) * (bx - ax) + (z - az) * (bz - az);
    return (Math.atan2(side(view.walkXZ, view.lookXZ, [x, z]), forward) * 180) / Math.PI;
  }
  expect(angle(walk(track))).toBeCloseTo(view.walkRightDeg, 2);
  expect(angle(xz(track))).toBeCloseTo(view.labelRightDeg, 2);
  const rings = recreation.track[`r${inventory.selectedRelation}`];
  for (const key of ["outer", "inner"]) {
    const angles = rings[key][0].map(angle);
    // The rings remain northeast of the lookup point, but the camera
    // now faces the roadside door rather than looking due north.
    const [ax, az] = view.walkXZ;
    expect(rings[key][0].every(([x, z]) => x > ax && z < az)).toBe(true);
    expect([Math.min(...angles), Math.max(...angles)].map((v) => +v.toFixed(2))).toEqual(
      view[key + "RightDeg"],
    );
  }
});
