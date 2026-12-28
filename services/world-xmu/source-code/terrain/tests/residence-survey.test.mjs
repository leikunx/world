import { expect, test } from "bun:test";
import { Scene } from "three";
import { inside, distanceToSegment } from "../../frontend-web-ux/src/pages/home/geography.ts";
import { campusPlaces } from "../../frontend-web-ux/src/pages/home/campus-index.ts";
import { survey } from "../residence-survey.mjs";
import { Game } from "../../frontend-web-ux/src/pages/home/game.ts";
import { Campus } from "../../frontend-web-ux/src/pages/home/campus.ts";
import { perimeterLines } from "../../frontend-web-ux/src/pages/home/perimeter-lines.ts";
import {
  arcadeRails,
  residenceLines,
} from "../../frontend-web-ux/src/pages/home/residence-lines.ts";
import { perimeter, wallRuns } from "../../frontend-web-ux/src/pages/home/perimeter.ts";
import { runtimeUpdate } from "../../../data/survey/gates/perimeter.json";
import inventory from "../../../data/survey/xmu-map/places.json";

test("the offline GIS contains every housing key and exactly the radar's open wall paths", () => {
  const { features } = survey();
  const keys = new Set(features.map((f) => f.id));
  expect(keys.size).toBe(features.length);
  const homes = features.filter((f) => f.geometry.type === "Point");
  const records = inventory.filter((p) => p.kind === "居住" && p.key.startsWith("b"));
  expect(
    homes
      .filter((f) => f.id.startsWith("b"))
      .map((f) => f.id)
      .sort(),
  ).toEqual(records.map((p) => p.key).sort());
  expect(homes.filter((f) => f.id.startsWith("S"))).toHaveLength(32);
  expect(homes.filter((f) => f.id.startsWith("N"))).toHaveLength(13);
  const dorms = homes.filter((f) => f.id.startsWith("D"));
  expect(dorms.map((f) => f.id)).toEqual(["D01", "D02", "D03"]);
  expect(homes).toHaveLength(244);
  expect(homes.filter((f) => f.id.startsWith("S08")).map((f) => f.properties.reference)).toEqual(
    Array(2).fill("https://zchqc.xmu.edu.cn/info/1482/198892.htm"),
  );
  expect(new Set(dorms.map((f) => f.properties.source)).size).toBe(3);
  const game = new Game();
  perimeter(new Campus(new Scene(), game, false));
  const lines = features.filter((f) => f.geometry.type === "LineString");
  expect(lines).toHaveLength(489);
  expect(lines).toHaveLength(game.walls.length);
  expect(lines.filter((f) => f.properties.kind === "perimeter")).toHaveLength(318);
  for (const [index, wall] of game.walls.entries()) {
    const { geometry, properties } = lines[index];
    expect(properties.source.length).toBeGreaterThan(0);
    expect([
      "既有连廊花栏",
      "未标日期街景",
      "局部推断",
      "片区街景参照",
      "校图鸟瞰参照",
      "校方图文参照",
      "园区外缘估绘",
    ]).toContain(properties.basis);
    expect(geometry.coordinates).toHaveLength(wall.length);
    for (const [i, [lng, lat]] of geometry.coordinates.entries()) {
      const [x, z] = wall[i];
      expect(Math.hypot((lng - 118.1) * 101390 - x, (24.437 - lat) * 110760 - z)).toBeLessThan(
        0.01,
      );
    }
  }
});

test("a reference to a court or street does not establish a wall around an individual residence", () => {
  const { features } = survey();
  const homes = features.filter((f) => f.geometry.type === "Point");
  const walls = new Map(
    features.filter((f) => f.geometry.type === "LineString").map((f) => [f.id, f.properties]),
  );
  const counts = {};
  for (const {
    properties: { wallScope, wallRefs, wallNote },
  } of homes) {
    expect(wallNote.length).toBeGreaterThan(0);
    counts[wallScope] = (counts[wallScope] ?? 0) + 1;
    expect(wallRefs === "").toBe(wallScope === "待核");
    for (const ref of wallRefs.split(",").filter(Boolean)) expect(walls.has(ref)).toBe(true);
  }
  expect(counts).toEqual({ 楼旁: 54, 花栏: 4, 片区: 127, 园区: 45, 院落: 8, 待核: 6 });
  const refs = (name) => homes.find((f) => f.properties.name === name).properties.wallRefs;
  for (let n = 1; n <= 13; n++) {
    const ids = refs("海韵北区住宅 · N" + String(n).padStart(2, "0")).split(",");
    const south = [6, 10, 11, 12].includes(n);
    const inside = south ? /^海韵二期/ : /^海韵北区住宅$/;
    expect(ids.length).toBe(south ? 42 : 19);
    for (const id of ids) expect(walls.get(id).name).toMatch(inside);
  }
  for (const [id, finish, route] of [
    ["P253", "灰白门架与伸缩栏", 479151628],
    ["P260", "斜砌石座与弧纹铁栏", 479151628],
    ["P263", "沿街柱廊与退入楼面", 127162237],
    ["P265", "低石座与弧纹铁栏", 127162237],
    ["P266", "红砖台阶侧栏", 127162237],
    ["P267", "红砖台阶楼门", 127162237],
  ]) {
    const section = walls.get(id);
    expect(section.finish).toBe(finish);
    expect(section.reference).toEndWith("/" + route);
    expect(section.source).toContain(route === 479151628 ? "2021 年 12 月" : "2017 年 4 月");
    expect(section.basis).toBe("园区外缘估绘");
  }
  expect(refs("芙蓉5")).toBe("");
  expect(refs("芙蓉6")).toBe("C85");
  expect(walls.get("C85")).toMatchObject({
    name: "芙蓉六舍后坡",
    kind: "rock",
    finish: "斜砌石挡墙",
    reference: "https://hqjt.xmu.edu.cn/info/3171/252671.htm",
  });
  expect(refs("芙蓉7")).toBe("C29");
  expect(walls.get("C29").name).toBe("芙蓉七舍");
  expect(refs("丰庭1")).toBe("C1,C2,C3,C4,C5,C6,C8,C138,C141,C144");
  expect(refs("丰庭2")).toBe("C7,C142,C143");
  expect(refs("丰庭3")).toBe("C9,C145");
  expect(refs("丰庭4")).toBe("C1,C8,C144");
  expect(refs("丰庭5")).toBe("C2,C3,C4");
  expect(refs("丰庭6")).toBe("C2,C3,C4,C5,C6,C138,C139,C140,C141");
  expect(walls.get("C3").finish).toBe("石柱弧顶双扇门");
  expect(walls.get("C142").finish).toBe("银灰色伸缩门");
  expect(walls.get("C145").reference).toEndWith("/390908");
  expect(refs("国光1")).toBe("C10,C11,C114,C115,C116,C117,C118,C119,C120");
  expect(refs("国光2")).toBe("C12,C13,C121,C122,C123,C124,C125,C126,C127");
  expect(walls.get("C11").reference).toEndWith("/386918");
  expect(walls.get("C13").reference).toEndWith("/386920");
  expect(refs("国光3")).toBe("C60,C61,C62,C75,C76,C77,C78,C79");
  expect(refs("凌云4")).toBe("C70,C71,C72,C73");
  expect(refs("凌云1")).toBe("C66,C67,C68,C135,C136,C137");
  expect(walls.get("C136")).toMatchObject({
    name: "凌云一舍竹坡",
    finish: "条石墙座与绿网",
    reference: "https://hqjt.xmu.edu.cn/info/3171/269972.htm",
  });
  expect(walls.get("C135").finish).toBe("低石座与绿网");
  expect(walls.get("C137").finish).toBe("低石座与绿网");
  expect(refs("凌云2")).toBe("C66,C67,C68,C69");
  expect(refs("凌云6")).toBe("C131,C132");
  expect(walls.get("C132").reference).toEndWith("/393368");
  expect(walls.get("C132").finish).toBe("斜砌石座与铁栏");
  expect(walls.get("C133").finish).toBe("横砌石挡墙");
  expect(walls.get("C134").finish).toBe("浅色低石栏");
  expect(refs("凌云7")).toBe("C74");
  expect(refs("博士后公寓4")).toBe("C64,C65");
  expect(refs("芙蓉8")).toBe("C30,C31,C45,C80,C81");
  expect(refs("芙蓉11")).toBe("C46,C80");
  expect(refs("芙蓉12")).toBe("C82");
  expect(refs("芙蓉10")).toBe("C83");
  expect(refs("芙蓉13")).toBe("C84");
  expect(walls.get("C84").source).toContain("拐角");
  expect(refs("大南5")).toBe("C128,C129");
  expect(refs("大南7")).toBe("C14,C15,C16,C17");
  for (const id of ["C14", "C15", "C16", "C17"]) expect(walls.get(id).finish).toBe("菱形透花石墙");
  for (const id of ["C128", "C129"]) expect(walls.get(id).finish).toBe("弧顶铁门扇");
  expect(refs("笃行1")).toBe("");
  expect(refs("笃行2")).toBe("C130");
  expect(refs("笃行3")).toBe("C130");
  expect(walls.get("C130").finish).toBe("横砌矮挡墙");
  for (const [house, id, finish] of [
    ["大南14", "C105", "台地石墙"],
    ["大南15", "C106", "浅色压顶矮墙"],
    ["大南16", "C107", "斜砌矮挡墙"],
  ]) {
    expect(refs(house)).toBe(id);
    const wall = walls.get(id);
    expect(wall.finish).toBe(finish);
    expect(wall.source).toContain("2014 年 4 月、2017 年 4 月");
  }
  const opposite = [...walls.values()].filter((w) => w.name.startsWith("大南北巷"));
  expect(opposite.filter((w) => w.finish === "石框门楼")).toHaveLength(2);
  expect(opposite.filter((w) => w.finish === "红色压顶石墙")).toHaveLength(4);
  expect(refs("凌云10")).toBe("C86,C87,C88");
  expect(["C86", "C87", "C88"].map((id) => walls.get(id).finish)).toEqual([
    "绿色弧顶低栏",
    "绿色弧顶低栏",
    "深色铁栏",
  ]);
  expect(walls.get("C88").reference).toBe("https://news.xmu.edu.cn/info/1012/41246.htm");
  expect(refs("凌云9")).toBe("");
  expect(refs("海滨新区一")).toBe("C41,C42,C90,C91,C92");
  expect(refs("海滨新区二")).toBe("C41,C42,C89");
  expect(refs("海滨新区三")).toBe("C39,C40");
  expect(refs("海滨01")).toBe("P142,P143,P144,P145");
  expect(refs("海滨06")).toBe("P145,P146,P147");
  expect(refs("海滨07")).toBe("P148,P149");
  expect(refs("海滨08")).toBe("P149,P150");
  expect(refs("海滨09")).toBe("P150,P151");
  expect(refs("海滨10")).toBe("P152");
  expect(refs("海滨18")).toBe("P153");
  expect(refs("海滨17").split(",")).not.toContain("P153");
  for (const [i, finish] of [
    "坡脚条石座铁栏",
    "石柱单扇铁门",
    "方石柱与金色尖饰铁栏",
    "石柱间横杆",
    "方石柱与金色尖饰铁栏",
    "临街楼面与退台",
    "方石柱与金色尖饰铁栏",
    "方石柱与金色尖饰铁栏",
    "石柱间横杆",
    "绿篱与石座铁栏",
    "绿篱与石座铁栏",
    "绿篱与石座铁栏",
  ].entries()) {
    const record = walls.get("P" + (142 + i));
    expect(record).toMatchObject({ chain: "海滨与东区南段", basis: "园区外缘估绘", finish });
    expect(record.source).toContain("2021 年 3 月");
  }
  expect(walls.get("P147").source).toContain("2019 年 9 月");
  for (const [start, end, finish] of [
    [156, 158, "林带低墙与绿篱"],
    [159, 164, "台地石挡墙与铁栏"],
    [165, 170, "坡缘石座与绿篱"],
    [171, 180, "石座铁栏"],
  ]) {
    for (let i = start; i <= end; i++) {
      const line = walls.get("P" + i);
      expect(line).toMatchObject({ chain: "海滨与东区南段", basis: "园区外缘估绘", finish });
      expect(line.source).toContain("2025 年");
      if (i <= 164) expect(line.reference).toBe("https://jjc.xmu.edu.cn/info/1021/1516.htm");
    }
  }
  expect(refs("海滨52")).toBe("C95");
  expect(refs("海滨54")).toBe("C94");
  expect(refs("海滨55")).toBe("C93");
  for (const id of ["C89", "C90"]) expect(walls.get(id).finish).toBe("弧顶双扇铁门");
  for (const h of homes.filter((h) => h.id.startsWith("D0")))
    expect(h.properties.reference).toBe("https://xsc.xmu.edu.cn/info/1021/22261.htm");
  expect(walls.get("P196")).toMatchObject({
    name: "海滨北段",
    finish: "林缘石挡墙与绿网",
    basis: "园区外缘估绘",
  });
  expect(walls.get("P196").source).toContain("未标日期");
  for (const [home, ref, finish] of [
    ["02", "C99", "石砌挡墙与绿网"],
    ["03", "C100", "覆藤挡墙"],
    ["04", "C56", "矮挡墙与绿网"],
    ["05", "C98", "石砌挡墙与绿网"],
    ["06", "C97", "分段栏板石墙"],
    ["07", "C55", "分段栏板石墙"],
    ["08", "C43", "覆藤挡墙"],
    ["09", "C101", "覆藤挡墙"],
    ["13", "C102", "石砌挡墙"],
    ["17", "C104", "低石墙"],
    ["21", "C103", "低石墙"],
    ["23", "C170", "草坪低石墙"],
    ["29", "C171", "草坪低石墙"],
    ["24", "C57", "石砌挡墙"],
    ["25", "C96", "覆藤挡墙"],
    ["30", "C58", "石砌挡墙"],
  ]) {
    expect(refs("海滨东区" + home)).toBe(ref);
    const edge = walls.get(ref);
    expect(edge.finish).toBe(finish);
    expect(edge.source).toContain(
      ["23", "25", "29", "30"].includes(home) ? "未标日期" : "2017 年 4 月",
    );
  }
  expect(refs("海滨东区01 · 北")).toBe("C100");
  expect(refs("海滨东区01 · 南")).toBe("C56,C99");
  expect(walls.get("C55").reference).toBe("https://hqjt.xmu.edu.cn/info/1017/56891.htm");
  expect(walls.get("C58").name).toContain("三十号");
});

test("different street finishes retain their dates and approximate alignments", () => {
  const byId = new Map(survey().features.map((f) => [f.id, f.properties]));
  for (const id of ["P214", "P215", "P216", "P217", "P218"]) {
    expect(byId.get(id).reference).toBe("https://news.xmu.edu.cn/info/1003/544552.htm");
    expect(byId.get(id).source).toContain("航拍");
  }
  for (const [id, finish] of [
    ["P215", "浅灰蘑菇石座与环饰铁栏"],
    ["P218", "浅灰蘑菇石座与环饰铁栏"],
    ["P219", "石挡墙与压顶"],
    ["P220", "绿篱围墙"],
  ]) {
    expect(byId.get(id).finish).toBe(finish);
    expect(byId.get(id).source).toContain("2026 年");
  }
  for (const [id, finish] of [
    ["P29", "凹槽石柱与尖顶铁栏"],
    ["P46", "斜砌石座铁栏"],
    ["P49", "低石座深色铁栏"],
    ["P53", "台阶旁高石座铁栏"],
    ["P56", "灰石挡墙"],
    ["P58", "石座浅色护栏"],
    ["P186", "覆藤挡墙"],
  ]) {
    const wall = byId.get(id);
    expect(wall.finish).toBe(finish);
    expect(wall.source).toContain(id === "P186" ? "2017 年 4 月" : "2021 年 3 月");
    expect(wall.basis).toBe("园区外缘估绘");
  }
});

test("every probe belongs to its own footprint and a playable destination", () => {
  const { features } = survey();
  const points = features.filter((f) => f.geometry.type === "Point");
  const polygons = features.filter((f) => f.geometry.type === "Polygon");
  const roofs = polygons.filter((f) => f.properties.kind === "housing");
  const links = polygons.filter((f) => f.properties.kind === "gallery");
  expect(roofs).toHaveLength(240);
  expect(links).toHaveLength(15);
  const rooms = new Map(campusPlaces.filter((p) => p.kind === "居住").map((p) => [p.key, p]));
  expect(rooms.size).toBe(218);
  expect(new Set(points.map((f) => f.properties.site))).toEqual(new Set(rooms.keys()));
  expect(roofs.flatMap((f) => f.properties.members.split(",")).sort()).toEqual(
    points.map((f) => f.id).sort(),
  );
  const outlines = new Map();
  for (const f of polygons) {
    const ring = f.geometry.coordinates[0].map(([lng, lat]) => [
      (lng - 118.1) * 101390,
      (24.437 - lat) * 110760,
    ]);
    expect(ring[0]).toEqual(ring.at(-1));
    const area =
      ring.slice(1).reduce((sum, [x, z], i) => sum + ring[i][1] * x - ring[i][0] * z, 0) / 2;
    expect(area, f.id).toBeGreaterThan(1);
    outlines.set(f.id, ring);
  }
  for (const f of points) {
    const { x, z, basis, roof } = f.properties;
    expect(basis.length).toBeGreaterThan(2);
    expect(inside(outlines.get(roof), x, z), f.id).toBe(true);
    const [lng, lat] = f.geometry.coordinates;
    expect(Math.hypot((lng - 118.1) * 101390 - x, (24.437 - lat) * 110760 - z)).toBeLessThan(0.01);
  }
  for (let n = 1; n <= 18; n++) {
    const wings = points.filter((f) => f.properties.site === "haiyun-" + n);
    const prefix = "S" + String(n).padStart(2, "0");
    const single = [11, 12, 15, 18].includes(n);
    expect(wings.map((f) => f.id)).toEqual(single ? [prefix] : [prefix + "A", prefix + "B"]);
    if (!single) expect(wings[0].properties.z).toBeLessThan(wings[1].properties.z);
    expect(links.filter((f) => f.properties.site === "haiyun-" + n)).toHaveLength(
      single || n === 13 ? 0 : n === 16 || n === 17 ? 2 : 1,
    );
  }
});

test("the survey note identifies the current model and distinguishes observed and estimated sections", async () => {
  const inputs = [
    ["perimeterLinesSHA256", "../frontend-web-ux/src/pages/home/perimeter-lines.ts"],
    ["haibinBankSHA256", "../frontend-web-ux/src/pages/home/haibin-bank.ts"],
    ["kindergartenBankSHA256", "../frontend-web-ux/src/pages/home/kindergarten-bank.ts"],
    ["lingyunApronSHA256", "../frontend-web-ux/src/pages/home/lingyun-apron.ts"],
    ["xiliPlanSHA256", "../frontend-web-ux/src/pages/home/xili-plan.ts"],
    ["lawBankSHA256", "../frontend-web-ux/src/pages/home/law-bank.ts"],
    ["perimeterPlanSHA256", "../frontend-web-ux/src/pages/home/perimeter-plan.ts"],
    ["residenceLinesSHA256", "../frontend-web-ux/src/pages/home/residence-lines.ts"],
    ["furongEastGateSHA256", "../frontend-web-ux/src/pages/home/furong-east-gate.ts"],
    ["eastPlanSHA256", "../frontend-web-ux/src/pages/home/east-plan.ts"],
    ["residenceRoofsSHA256", "../../data/survey/xmu-map/residence-roofs.json"],
  ];
  for (const [field, file] of inputs) {
    const bytes = await Bun.file(new URL("../" + file, import.meta.url)).arrayBuffer();
    expect(new Bun.CryptoHasher("sha256").update(bytes).digest("hex"), file).toBe(
      runtimeUpdate[field],
    );
  }
  expect(perimeterLines).toHaveLength(runtimeUpdate.perimeterChains);
  const exterior = wallRuns();
  expect(exterior).toHaveLength(runtimeUpdate.wallRuns);
  expect(exterior.reduce((s, w) => s + w.length, 0)).toBeCloseTo(runtimeUpdate.wallRunsLengthM, 3);
  const length = (edges) =>
    edges.reduce(
      (d, [, , path]) =>
        d +
        path.slice(1).reduce((s, [x, z], i) => s + Math.hypot(x - path[i][0], z - path[i][1]), 0),
      0,
    );
  expect(residenceLines).toHaveLength(runtimeUpdate.residentialRuns);
  expect(length(residenceLines)).toBeCloseTo(runtimeUpdate.residentialLengthM, 3);
  expect(arcadeRails()).toHaveLength(runtimeUpdate.gardenRuns);
  expect(length(arcadeRails())).toBeCloseTo(runtimeUpdate.gardenLengthM, 3);
  const lines = survey().features.filter((f) => f.geometry.type === "LineString");
  const byBasis = (label) => lines.filter((f) => f.properties.basis === label).map((f) => f.id);
  expect(byBasis("校方图文参照")).toEqual([
    "C84",
    "C85",
    "C86",
    "C87",
    "C88",
    "C135",
    "C136",
    "C137",
  ]);
  expect(byBasis("片区街景参照")).toHaveLength(125);
  expect(byBasis("未标日期街景")).toEqual(["C46", "C58", "C82", "C83", "C96", "C170", "C171"]);
  expect(byBasis("校图鸟瞰参照")).toEqual(["C53", "C54"]);
  expect(byBasis("局部推断")).toEqual(["C32", "C33", "C34", "C35", "C36"]);
  expect(byBasis("园区外缘估绘")).toHaveLength(exterior.length);
  expect(byBasis("既有连廊花栏")).toHaveLength(arcadeRails().length);
});

test("no mapped fence or retaining wall cuts a residential wing or gallery", () => {
  const { features } = survey();
  const project = ([u, v]) => [(u - 118.1) * 101390, (24.437 - v) * 110760];
  const lots = features
    .filter((f) => f.geometry.type === "Polygon")
    .map((f) => {
      const ring = f.geometry.coordinates[0].map(project);
      const xs = ring.map((p) => p[0]),
        zs = ring.map((p) => p[1]);
      return {
        id: f.id,
        ring,
        west: Math.min(...xs),
        east: Math.max(...xs),
        north: Math.min(...zs),
        south: Math.max(...zs),
      };
    });
  // The sign tells which side of edge AB a point is on. Also test point
  // distances to catch collinear edges, touching endpoints and short returns.
  const side = ([a, b], [u, v], [x, z]) => (u - a) * (z - b) - (v - b) * (x - a);
  const overlaps = (a, b, c, d) =>
    (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) ||
    Math.min(
      distanceToSegment(...a, c, d),
      distanceToSegment(...b, c, d),
      distanceToSegment(...c, a, b),
      distanceToSegment(...d, a, b),
    ) < 0.01;
  const hits = [];
  for (const f of features) {
    if (f.geometry.type !== "LineString") continue;
    const path = f.geometry.coordinates.map(project);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      for (const { id, ring, west, east, north, south } of lots) {
        if (
          Math.max(a[0], b[0]) < west - 0.01 ||
          Math.min(a[0], b[0]) > east + 0.01 ||
          Math.max(a[1], b[1]) < north - 0.01 ||
          Math.min(a[1], b[1]) > south + 0.01
        )
          continue;
        if (inside(ring, ...a) || ring.slice(1).some((d, j) => overlaps(a, b, ring[j], d)))
          hits.push([f.id, i, id]);
      }
    }
  }
  expect(hits).toEqual([]);
});
