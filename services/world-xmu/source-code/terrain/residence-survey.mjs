// Offline inspection only. Run from the service directory with Bun.
// Coordinates describe the simulated campus. See not-code/residence-walls.md.
import { resolve } from "node:path";
import { haibinDorms, haibinRowLots } from "../frontend-web-ux/src/pages/home/haibin-rows.ts";
import { campusPlaces } from "../frontend-web-ux/src/pages/home/campus-index.ts";
import { haibinLots } from "../frontend-web-ux/src/pages/home/haibin-lots.ts";
import { hillsideLots } from "../frontend-web-ux/src/pages/home/hillside-lots.ts";
import { map } from "../frontend-web-ux/src/pages/home/geography.ts";
import roofs from "../../data/survey/xmu-map/residence-roofs.json";
import {
  apartmentWing,
  apartmentWings,
  apartmentNumbers,
  blockOutline,
  galleries,
  staffPlan,
} from "../frontend-web-ux/src/pages/home/east-plan.ts";
import { perimeterLines } from "../frontend-web-ux/src/pages/home/perimeter-lines.ts";
import { perimeterFinish } from "../frontend-web-ux/src/pages/home/perimeter-plan.ts";
import { retainingEdge } from "../frontend-web-ux/src/pages/home/kindergarten-bank.ts";
import { wallRuns } from "../frontend-web-ux/src/pages/home/perimeter.ts";
import {
  residenceLines,
  streetBank,
  arcadeRails,
} from "../frontend-web-ux/src/pages/home/residence-lines.ts";
import coverage from "../../data/survey/xmu-map/coverage.json";

const toMap = ([x, z]) => [
  Number((118.1 + x / 101390).toFixed(7)),
  Number((24.437 - z / 110760).toFixed(7)),
];
const point = (id, name, source, x, z, site = id) => ({
  type: "Feature",
  id,
  properties: { name, source, x, z, site },
  geometry: { type: "Point", coordinates: toMap([x, z]) },
});
// RFC 7946 exterior rings run counterclockwise in longitude/latitude.
// Game z points south. Winding is checked after projection.
function polygon(id, properties, ring) {
  const path = ring.map(toMap);
  const [u, v] = path[0];
  const [endU, endV] = path.at(-1);
  if (endU !== u || endV !== v) path.push([u, v]);
  const signed = path.slice(1).reduce((sum, [x, y], i) => {
    const [a, b] = path[i];
    return sum + (a - u) * (y - v) - (b - v) * (x - u);
  }, 0);
  if (!signed) throw Error("Degenerate outline " + id);
  if (signed < 0) path.reverse();
  return { type: "Feature", id, properties, geometry: { type: "Polygon", coordinates: [path] } };
}
const line = (id, name, kind, evidence, path) => {
  const length = path
    .slice(1)
    .reduce((sum, [x, z], i) => sum + Math.hypot(x - path[i][0], z - path[i][1]), 0);
  return {
    type: "Feature",
    id,
    properties: {
      name,
      kind,
      ...evidence,
      length_m: Number(length.toFixed(3)),
    },
    geometry: { type: "LineString", coordinates: path.map(toMap) },
  };
};

// These are checks on the construction and side of the street, not on the
// exact length or the position of every bend. Keep this out of the client.
const streetObservations = {
  丰庭北院: "丰庭临街面 · 铁栏在路口转角，与黑色双扇门相接",
  丰庭东院: "丰庭东侧 · 第二道黑色双扇门与北面近乎垂直",
  国光路北: "国光 1、2 号拱廊一侧 · 红砖柱与石砌墙",
  国光北巷: "国光背巷 · 沿楼排方向接短墙，转角估绘",
  大南路南: "国光对街 · 大南浅色楼间的透花墙，按山墙分段",
  凌峰南坡: "凌峰南侧 · 石砌挡墙沿路弯折",
  凌峰西坡: "凌峰西侧 · 浅色石栏与沿路挡墙分开",
  敬贤: "敬贤弯道上方 · 低墙与短栏",
  勤业路: "勤业餐厅附近 · 坡脚矮墙和对侧高护坡分开",
  南光台地: "南光楼前 · 沿台地边沿的低栏",
  石井路堑: "芙蓉路石井一侧 · 路堑石墙与墙头护栏",
  南光路堑: "芙蓉路南光一侧 · 高差挡墙沿坡收分",
  芙蓉七舍: "芙蓉 7 号 · 临路一侧铁栏",
  石井北院: "石井北面 · 有石柱、球灯的铁栏与道路挡墙分开",
  海滨西坡: "海滨新区西侧坡道 · 石砌挡墙与高处护栏",
  海滨北坡: "海滨 52、54 附近 · 楼后上坡的石墙",
  海滨中坡: "海滨中路附近 · 两排楼之间较低的石砌挡墙",
  海滨路: "海滨路沿线 · 沿道路边坡接短挡墙",
  芙蓉八舍: "芙蓉 8 号 · 近路铁栏，与 7 号段分开",
  白城坡西: "白城校门内 · 弯道西侧带栏挡墙",
  白城坡东: "白城门内弯道东侧 · 挡墙与栏杆分段布置",
  白城南段: "白城门内南段 · 沿路浅色墙面",
  海滨餐厅北坡: "海滨餐厅对面 · 石墙在上坡之前收头",
  海滨东区七号西坡: "东区 07 号西侧 · 挡墙沿坡台拐角",
  海滨东区四号东坡: "东区 04 号东侧 · 低墙在路口前结束",
  海滨东区二十四号: "东区 24 号楼旁 · 石砌挡墙沿巷道折转",
  海滨东区三十号: "东区 30 号楼旁 · 石砌挡墙沿巷道折转",
};
const inferred = {
  丰庭西院: "丰庭西侧房角与邻接铁栏",
  丰庭南院: "丰庭 3、4 号楼一带的空地与相邻栏杆方向",
  石井西院: "石井西端路堑与楼间空地",
  石井南院: "石井南侧台地边缘、院路与 6 号楼房角",
  石井东院: "石井东侧坡脚与最外一排屋面",
  芙蓉十一舍: "芙蓉 11 号附近相邻铁栏的收头",
  海滨东区南坡: "东区南侧坡脚与楼体间距",
};

function frontage(name, kind) {
  if (name === streetBank)
    return {
      basis: "片区街景参照",
      source: "2017 曾厝垵北二路弯道两向街景中的斜砌石坡西段，西侧收头估绘",
      finish: "斜砌挡墙与护栏",
    };
  if (name === "海滨中路东侧" || name === "海滨餐厅后院")
    return {
      basis: "校图鸟瞰参照",
      source: "校图搜索海滨餐厅 · 中路东侧浅色栏杆与餐厅后折角，按航片路缘估绘",
    };
  if (kind === "garden") return { basis: "既有连廊花栏", source: "连廊前花栏 · 按台阶和花坛分段" };
  if (inferred[name])
    return { basis: "局部推断", source: "局部推断 · " + inferred[name] + "，未核实全段" };
  const observation = streetObservations[name];
  if (!observation) throw Error("Missing frontage reference for " + name);
  return { basis: "片区街景参照", source: "历史街景参照 · " + observation + "，端点估绘" };
}

export function survey() {
  // Keep aliases searchable but export a shared roof just once. Unlike the
  // illustrated map's elevated pins, these are game foundation envelopes.
  const homes = [],
    outlines = new Map();
  function register(home, id, basis, ring) {
    const roof = "R-" + id;
    homes.push(home);
    const { name, source } = home.properties;
    home.properties.roof = roof;
    home.properties.basis = basis;
    const prior = outlines.get(roof);
    if (prior) {
      prior.properties.members += "," + home.id;
      prior.properties.name += " / " + name;
    } else {
      outlines.set(
        roof,
        polygon(roof, { kind: "housing", name, members: home.id, basis, source }, ring),
      );
    }
  }
  const main = new Map(map.buildings.map(([key, , ring]) => [key, ring]));
  const coast = [...haibinLots, ...haibinRowLots];
  for (const { key, name, x, z, origin, kind } of campusPlaces) {
    if (kind !== "居住" || !(key.startsWith("b") || haibinDorms.some((d) => d.key === key)))
      continue;
    if (key.startsWith("b") && coverage.records[key]?.[0] !== "roof")
      throw Error("Missing residential roof sample " + key);
    const [, a, b] = coverage.records[key] ?? [];
    const lot = roofs[key];
    const src = "厦大校图 · " + key.slice(1).split("-")[0];
    if (typeof lot === "number") {
      register(
        point(key, name, src + " · OSM " + lot, a ?? x, b ?? z),
        "osm-" + lot,
        "校图与楼排配准",
        main.get(lot),
      );
    } else if (lot) {
      const basis = lot === "b391407" ? "树冠遮挡 · 低置信估绘" : "校图与航片补绘";
      register(point(key, name, src, a ?? x, b ?? z), lot, basis, blockOutline(hillsideLots[lot]));
    } else {
      const row = coast.find(([u, v]) => u === x && v === z);
      if (!row) throw Error("Unknown residence " + key);
      const osm = key.startsWith("D");
      register(
        point(key, name, osm ? origin.url : src, a ?? x, b ?? z),
        key === "b510828-b" ? "b510828-a" : key === "b510625" ? "b504663" : key,
        osm ? "OSM 名称与楼排配准" : "校图与海滨楼排配准",
        blockOutline(row),
      );
    }
  }
  // The number identifies the court. A/B identify the north/south wings
  // in this model only. N codes identify representative staff models.
  const apartments = apartmentWings.map((lot, i) => {
    const n = apartmentNumbers[i];
    const side = apartmentWing(i);
    const wing = !side ? "" : side === "北翼" ? "A" : "B";
    const key = "S" + String(n).padStart(2, "0") + wing;
    const name = "海韵学生公寓" + n + "号楼" + (side ? " · " + side : "");
    const src =
      "航片屋脊、公开地图楼号与 OSM 1587334090" + ([1, 6, 16].includes(n) ? " · 校图楼号旁证" : "");
    return { home: point(key, name, src, lot[0], lot[1], "haiyun-" + n), lot };
  });
  for (const { home, lot } of apartments.sort((a, b) => a.home.id.localeCompare(b.home.id)))
    register(home, home.id, "公寓楼排估绘", blockOutline(lot));
  staffPlan.forEach((lot, i) => {
    const key = "N" + String(i + 1).padStart(2, "0");
    register(
      point(
        key,
        "海韵北区住宅 · " + key,
        "航片屋脊与 OSM 1587393253 · 模型序号",
        lot[0],
        lot[1],
        "haiyun-housing",
      ),
      key,
      "住宅示意模型",
      blockOutline(lot),
    );
  });
  for (const { number, lot } of galleries) {
    const id = "G" + String(number).padStart(2, "0");
    outlines.set(
      id,
      polygon(
        id,
        {
          kind: "gallery",
          name: "海韵学生公寓" + number + "号楼 · 连廊",
          site: "haiyun-" + number,
          basis: "公寓连廊估绘",
          source: "航片屋脊 · 连接方向及宽度为估计",
        },
        blockOutline(lot),
      ),
    );
  }
  const streets = [...residenceLines, ...arcadeRails()].map(([name, kind, path], i) =>
    line("C" + (i + 1), name, kind, frontage(name, kind), path),
  );
  const sources = new Map(perimeterLines.map(({ name, source }) => [name, source]));
  const finishes = {
    bank: "斜砌挡墙与护栏",
    red: "红砖座铁栏",
    coast: "高石座铁栏",
    dark: "深色铁栏",
    street: "矮石座铁栏",
    light: "浅色石柱铁栏",
  };
  const outside = wallRuns().map(({ x, z, yaw, length, name }, i) => {
    const a = (Math.cos(yaw) * length) / 2,
      b = (Math.sin(yaw) * length) / 2;
    return line(
      "P" + (i + 1),
      name,
      "perimeter",
      {
        basis: "园区外缘估绘",
        source: sources.get(name),
        finish:
          name === "思明西南段" && z > retainingEdge[0][1]
            ? "临海挡墙"
            : finishes[perimeterFinish({ name, x, z })],
      },
      [
        [x - a, z + b],
        [x + a, z - b],
      ],
    );
  });
  return {
    type: "FeatureCollection",
    name: "厦大漫游 · 思明住宅与围墙（游戏估绘）",
    attribution:
      "© OpenStreetMap contributors (ODbL) · 厦门大学地图 · Esri World Imagery · 百度地图与腾讯地图公开视图参照 · 游戏模型估绘",
    features: [...homes, ...outlines.values(), ...outside, ...streets],
  };
}

if (import.meta.main) {
  const dest = process.argv[2];
  if (!dest || !dest.endsWith(".geojson")) throw Error("Provide an output .geojson path");
  const result = survey();
  await Bun.write(resolve(dest), JSON.stringify(result) + "\n");
  for (const type of ["Point", "Polygon", "LineString"])
    console.log(type, result.features.filter((f) => f.geometry.type === type).length);
}
