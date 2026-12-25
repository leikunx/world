// Offline inspection only. Run from the service directory with Bun.
// Coordinates describe the simulated campus. See not-code/residence-walls.md.
import { wallContext, terraceObservations } from "./residence-context.mjs";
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
  isHaiyun2015,
  northHousing,
  secondPhase,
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
  海滨北坡: "海滨新区三号楼前 · 坡顶路口的低石墙",
  海滨路: "海滨路沿线 · 沿道路边坡接短挡墙",
  芙蓉东路院前: "2017 年 4 月 · 芙蓉 6 号商铺以东、11 号山墙以西，铁栏在台阶两侧分段",
  白城坡西: "白城校门内 · 弯道西侧带栏挡墙",
  白城坡东: "白城门内弯道东侧 · 挡墙与栏杆分段布置",
  白城南段: "白城门内南段 · 沿路浅色墙面",
  海滨餐厅北坡: "海滨餐厅对面 · 石墙在上坡之前收头",
};
const inferred = {
  石井西院: "石井西端路堑与楼间空地",
  石井南院: "石井南侧台地边缘、院路与 6 号楼房角",
  石井东院: "石井东侧坡脚与最外一排屋面",
};

// Public views without a capture date are usable only where we can
// match the street and adjoining facades. Keep this evidence distinct.
const undated = {
  芙蓉十一舍: "从隧道西口向餐厅回看可见开敞走廊前的铁栏，东端在爬藤山墙旁收头",
  芙蓉十二舍东侧: "东苑餐厅对面，球场南侧山墙与楼间绿地旁可见短铁栏",
  芙蓉十舍东侧: "芙蓉餐厅对面的山墙与绿地间可见短铁栏，树荫下收头待核",
};

const april2017 = {
  海滨新区东栏: "从海滨餐厅往北上坡，路西侧白色楼排前可见黑色铁栏和金色饰件",
  海滨新区二号院门: "第二排白色楼东山墙旁的弧顶双扇门，门宽按巷道和相邻树位估计",
  海滨新区一号院门: "靠餐厅一排白色楼东山墙旁的弧顶双扇门，门宽按山墙和台地估计",
  海滨新区南栏: "一号楼与海滨餐厅之间的院栏，南端承托石座升高",
  海滨新区石座: "隔街可见海滨餐厅，路口西侧石座上的铁栏沿转角折回",
  海滨五十五号边坡: "粉色楼排的北端挡墙，墙脚随坡面收低，护栏在石墙顶部",
  海滨五十四号边坡: "中间一排住宅的斜砌挡墙，侧巷旁收头",
  海滨五十二号边坡: "餐厅对街路口东侧的弧形石墙，树下局部垂藤，绿栏长度估绘",
  国光三号院前: "国光路三北侧 · 红砖柱与石墙在拱廊前分段",
  国光三号院门: "国光 3 号临街西端 · 两片铁门向院内折入，按当时外观表现",
  博后上巷: "博士后公寓 1 号下方 · 石砌挡墙在台阶旁终止",
  博后下巷北坡: "博士后公寓 4 号下方巷道北侧 · 高斜砌石墙",
  博后下巷南坡: "下巷南侧 · 石墙向东降低，西段有垂藤",
  凌云北路东院: "公示栏以北 · 道路东侧的黑铁栏、院门与返折段",
  凌云北路西栏: "公示栏对街 · 人行道临坡一侧的浅色低石栏",
  凌云四舍东侧: "凌云 7 号对街 · 林内铁门和围栏，转角靠近树下坡脚",
  凌云四舍弯道: "凌云北路弯道 · 4 号下方斜砌石坡与上部栏杆分开",
  凌云七舍东坡: "7 号东侧回头弯 · 山路低侧的石栏",
};

function frontage(name, kind) {
  if (name === "国光路北" || name === "国光北巷") {
    const first = name === "国光路北";
    return {
      basis: "片区街景参照",
      finish: first ? "带公告栏的砖柱石墙" : "红砖压顶矮石墙",
      reference: "https://map.xmu.edu.cn/#/detail/fireBound/" + (first ? "386918" : "386920"),
      source:
        "2014 年 4 月、2017 年 4 月 · " +
        (first ? "一巷对照砖柱和公告栏，东端折向拱廊" : "二巷石墙在拱廊前分段，东端接房角") +
        "。沿各自楼排配准，门柱间距与墙角为估绘",
    };
  }
  if (name === "大南路南" || name === "大南五号院门") {
    const door = kind === "gate";
    return {
      basis: "片区街景参照",
      finish: door ? "弧顶铁门扇" : "菱形透花石墙",
      reference: "https://map.xmu.edu.cn/#/detail/fireBound/390595",
      source: door
        ? "2017 年 4 月 · 一巷对向视角可辨门柱的 5 号、铁拱和两扇门。门扇角度按游戏步行宽度调整"
        : "2014 年 4 月、2017 年 4 月 · 一巷南侧石墙上有菱形镂空。以国光 1 号拱廊和转角山墙定位，折点估绘",
    };
  }
  if (name === "笃行楼后坡脚")
    return {
      basis: "片区街景参照",
      finish: "横砌矮挡墙",
      reference: "https://map.xmu.edu.cn/#/detail/fireBound/391077",
      source:
        "2014 年 4 月、2017 年 4 月 · 从笃行 2、3 号之间可见草坡下的横砌墙。只估绘楼间可见的一段，树下是否与大南 16 号斜砌挡墙相接待核",
    };
  if (name.startsWith("大南北巷"))
    return {
      basis: "片区街景参照",
      finish: kind === "gate" ? "石框门楼" : "红色压顶石墙",
      source:
        "2014 年 4 月、2017 年 4 月 · 红顶楼外的高墙在交叉口折转，两座门楼之间有一段临街外墙。巷内延伸长度为估计，不据此推定属于 15 号",
    };
  if (terraceObservations[name]) {
    const { finish, note, dates, undated: noDate } = terraceObservations[name];
    return {
      basis: noDate ? "未标日期街景" : "片区街景参照",
      finish,
      source:
        (noDate ? "未标日期" : (dates ?? "2017 年 4 月")) + " · " + note + "墙线按楼排和道路估绘",
      ...(["覆藤挡墙", "分段栏板石墙"].includes(finish)
        ? { reference: "https://hqjt.xmu.edu.cn/info/1017/56891.htm" }
        : {}),
    };
  }
  if (name.startsWith("丰庭")) {
    const front = {
      丰庭北院: "笃行对街的双扇门两侧是分层石柱。对照两栋山墙和楼间巷道定位",
      丰庭北院小门: "较窄的弧顶门在凸出的楼翼西侧，靠近门边的行道树",
      丰庭东北角: "铁栏沿临街楼排延伸，在敬贤路口折转",
      丰庭东院: "靠巷口的弧顶门与两侧栏杆连成一线，向南折到伸缩门一侧",
      丰庭东院侧门: "楼侧小径前有加密立柱和金色球头，按窄门估绘，构造待核",
      丰庭东院伸缩门: "浅色门柱和银灰色交叉杆位于沿街铁栏后方",
      丰庭东院南段: "石座上的深色铁栏绕过 2 号的山墙，树下的回折长度待核",
      丰庭西院: "西巷可见黑色弧顶门，铁栏在浅色山墙处中断",
      丰庭三号东栏: "大南路沿街铁栏位于拱门东侧，止于红砖山墙角",
      丰庭三号西栏: "大南路沿街铁栏位于拱门西侧，西端靠近商铺",
    }[name];
    if (!front) throw Error("Missing Fengting reference for " + name);
    return {
      basis: "片区街景参照",
      source: "2017 年 4 月 · " + front + "。按相邻路口、楼角及铺地估绘",
      finish: name.endsWith("伸缩门")
        ? "银灰色伸缩门"
        : name.endsWith("侧门")
          ? "窄铁门（估）"
          : kind !== "gate"
            ? "带金色饰件的铁栏"
            : name === "丰庭北院"
              ? "石柱弧顶双扇门"
              : "弧顶双扇铁门",
      reference: name.startsWith("丰庭三号")
        ? "https://map.xmu.edu.cn/#/detail/fireBound/390908"
        : "https://www.openstreetmap.org/way/" +
          (name.startsWith("丰庭东")
            ? 425103818
            : name.startsWith("丰庭西")
              ? 164548748
              : 971520707),
    };
  }
  if (name.startsWith("凌云一舍"))
    return {
      basis: "校方图文参照",
      finish: name.endsWith("竹坡") ? "条石墙座与绿网" : "低石座与绿网",
      reference: "https://hqjt.xmu.edu.cn/info/3171/269972.htm",
      source:
        "厦大后勤集团 2025 年 6 月 9 日照片 · " +
        (name.endsWith("场边")
          ? "石凳后的矮墙和绿色焊网"
          : name.endsWith("竹坡")
            ? "竹林下的网栏沿抬高的石座折向场角"
            : "网栏在场地尽头向楼角短折") +
        "。以楼翼长边、晒衣架和场地边线估绘，未连接北路铁栏",
    };
  if (name.startsWith("凌云六舍"))
    return {
      basis: "片区街景参照",
      finish: kind === "gate" ? "双扇铁门" : "斜砌石座与铁栏",
      reference: "https://map.xmu.edu.cn/#/detail/fireBound/393368",
      source:
        "2014 年 4 月、2017 年 4 月 · 以西山墙的凌云 6 楼号、墙角和岔路配准，院门退入前坪。石墙顶的铁栏与公示栏旁的院门分开估绘",
    };
  if (name.startsWith("凌云北路上坡"))
    return {
      basis: "片区街景参照",
      finish: kind === "rail" ? "浅色低石栏" : "横砌石挡墙",
      source:
        "2017 年 4 月 · 沿上坡支路看向勤业 6 号，西侧铺砖便道有低石栏，东侧排水沟旁的石墙逐渐升高。折点和收头估绘",
    };
  if (name.startsWith("凌云十舍"))
    return {
      basis: "校方图文参照",
      finish: kind === "hoop" ? "绿色弧顶低栏" : "深色铁栏",
      reference: "https://news.xmu.edu.cn/info/1012/41246.htm",
      source:
        "厦大新闻网 2021 年 8 月 2 日报道，凌云十活动场改建时外移园区围栏。现场照片可见" +
        (kind === "iron"
          ? "场地东端深色铁栏"
          : name.endsWith("场边")
            ? "南侧绿色低栏"
            : "楼前短绿色低栏") +
        "，按楼排、路弯和航片估绘。场内低栏与园区边界分别记录",
    };
  if (name === "芙蓉六舍后坡")
    return {
      basis: "校方图文参照",
      finish: "斜砌石挡墙",
      source:
        "厦大后勤集团 2022 年 4 月 6 日芙蓉六后侧清理活动照片可见草坡和斜砌石墙。按楼背、坡面及上方巷道估绘，照片未显示墙体全长",
      reference: "https://hqjt.xmu.edu.cn/info/3171/252671.htm",
    };
  if (name === "芙蓉十三舍西坡")
    return {
      basis: "校方图文参照",
      finish: "覆藤坡墙",
      reference: "https://hqjt.xmu.edu.cn/info/3171/252651.htm",
      source:
        "厦大后勤集团 2022 年 4 月 1 日和 24 日报道均提到芙蓉十三围墙拐角。西侧坡向、墙体转折及长度均按地形与楼排估绘",
    };
  if (undated[name])
    return { basis: "未标日期街景", source: "未标日期 · " + undated[name] + "，长度估绘" };
  if (name === "芙蓉东路院门")
    return {
      basis: "片区街景参照",
      source:
        "2017 年 4 月芙蓉东路台阶和球灯门柱，未标日期的隧道口视角另见双扇铁门。门宽和级数估绘",
    };
  if (april2017[name])
    return {
      basis: "片区街景参照",
      source: "2017 年 4 月 · " + april2017[name] + "，端点估绘",
      ...(name === "国光三号院门" ? { finish: "折入的铁门扇" } : {}),
      ...(name.startsWith("海滨新区")
        ? {
            finish:
              kind === "gate" ? "弧顶双扇铁门" : kind === "bank" ? "石座铁栏" : "带金色饰件的铁栏",
          }
        : {}),
      ...(name.startsWith("海滨五")
        ? {
            finish: kind === "bank" ? "斜砌挡墙与绿栏" : "斜砌挡墙",
          }
        : {}),
    };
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
      const home = point(key, name, osm ? origin.url : src, a ?? x, b ?? z);
      if (osm) home.properties.reference = "https://xsc.xmu.edu.cn/info/1021/22261.htm";
      register(
        home,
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
      "航片屋脊、公开地图楼号与 OSM 1587334090" +
      ([1, 6, 16].includes(n)
        ? " · 校图楼号旁证"
        : n === 8
          ? " · 厦大资产处 2025 年 6 月 18 日公告旁证楼号"
          : "");
    const home = point(key, name, src, lot[0], lot[1], "haiyun-" + n);
    if (n === 8) home.properties.reference = "https://zchqc.xmu.edu.cn/info/1482/198892.htm";
    return { home, lot };
  });
  for (const { home, lot } of apartments.sort((a, b) => a.home.id.localeCompare(b.home.id)))
    register(home, home.id, "公寓楼排估绘", blockOutline(lot));
  northHousing.forEach((lot, i) => {
    const key = "N" + String(i + 1).padStart(2, "0");
    register(
      point(
        key,
        "海韵北区住宅 · " + key,
        secondPhase(i)
          ? "航片屋脊与 OSM 127162237 以南住宅区 · 模型序号"
          : "航片屋脊与 OSM 1587393253 · 模型序号",
        lot[0],
        lot[1],
        "haiyun-housing",
      ),
      key,
      "住宅示意模型",
      blockOutline(lot),
    );
  });
  for (const { number, sign, lot } of galleries) {
    const paired = isHaiyun2015(number);
    const id = "G" + String(number).padStart(2, "0") + (paired ? (sign > 0 ? "E" : "W") : "");
    outlines.set(
      id,
      polygon(
        id,
        {
          kind: "gallery",
          name:
            "海韵学生公寓" +
            number +
            "号楼 · " +
            (paired ? (sign > 0 ? "东连廊" : "西连廊") : "连廊"),
          site: "haiyun-" + number,
          basis: "公寓连廊估绘",
          source: paired
            ? "厦大后勤集团 71201 号报道、航片屋脊 · 两端连接宽度估绘"
            : "航片屋脊 · 连接方向及宽度为估计",
        },
        blockOutline(lot),
      ),
    );
  }
  // C146–C169 were assigned to the cloister before the two eastern
  // lawn edges were verified. Retain those IDs in every exported directory
  // without changing the runtime order used for picking and collisions.
  const original = 145;
  const garden = arcadeRails();
  const streets = [...residenceLines, ...garden].map(([name, kind, path], i) => {
    const number =
      i < original
        ? i + 1
        : i < residenceLines.length
          ? i + 1 + garden.length
          : i - residenceLines.length + original + 1;
    return line("C" + number, name, kind, frontage(name, kind), path);
  });
  const sources = new Map(perimeterLines.map(({ name, source }) => [name, source]));
  const finishes = {
    drive: "灰白门架与伸缩栏",
    fan: "斜砌石座与弧纹铁栏",
    fanLow: "低石座与弧纹铁栏",
    gallery: "沿街柱廊与退入楼面",
    cheek: "西里台阶侧栏",
    landing: "西里台阶上沿",
    lip: "西里台阶侧石",
    brickRail: "红砖台阶侧栏",
    brickDoor: "红砖台阶楼门",
    grove: "林带低墙与绿篱",
    podium: "台地石挡墙与铁栏",
    cutbank: "坡缘石座与绿篱",
    arts: "石座铁栏",
    foot: "坡脚条石座铁栏",
    wicket: "石柱单扇铁门",
    seaside: "方石柱与金色尖饰铁栏",
    barrier: "石柱间横杆",
    ochre: "临街楼面与退台",
    planted: "绿篱与石座铁栏",
    woodland: "林缘石挡墙与绿网",
    wrought: "浅灰蘑菇石座与环饰铁栏",
    granite: "石挡墙与压顶",
    hedge: "绿篱围墙",
    ivy: "覆藤挡墙",
    stadium: "凹槽石柱与尖顶铁栏",
    diamond: "斜砌石座铁栏",
    avenue: "低石座深色铁栏",
    terrace: "台阶旁高石座铁栏",
    cut: "灰石挡墙",
    pale: "石座浅色护栏",
    bank: "斜砌挡墙与护栏",
    track: "条石座黑色环饰尖顶铁栏",
    climber: "覆藤绿网与花篱",
    red: "红砖座铁栏",
    coast: "高石座铁栏",
    dark: "深色铁栏",
    street: "矮石座铁栏",
    light: "浅色石柱铁栏",
  };
  // A street elevation constrains the finish, not the survey endpoints.
  const streetViews = {
    track: "全景 076、077 可见跑道外的条石座和黑色尖顶铁栏，两排环饰",
    climber: "全景 078、079 可辨沿路的绿网和开花灌木，网与跑道铁栏的分界未测",
    drive: "2021 年 12 月曾厝垵西里沿街门架、灰石柱、白色伸缩栏，门架深度按比例估绘",
    fan: "2021 年 12 月曾厝垵西里斜砌石块与黑色弧纹铁栏，转角以人行道和临街柱列校准",
    fanLow: "2017 年 4 月北二路石座较低，弧纹铁栏沿行道树延伸，在红砖台阶及铺地前回折",
    gallery: "2017 年 4 月北二路柱廊，柱后楼面按航片屋脊估绘，背立面及高度仅作示意",
    cheek: "2021 年 12 月西里台阶旁有石基和铁栏，树下高差与深度按楼面估绘",
    landing: "2021 年 12 月西里台阶后方为墙面和台地，后退距离、阶数及高度估绘",
    lip: "2021 年 12 月西里台阶侧石到平台收头，铁栏在街面继续",
    brickRail: "2017 年 4 月北二路红砖台阶与两侧扶手，阶数与坡度按场景估计",
    brickDoor: "2017 年 4 月北二路红砖台阶对应楼上层的深色双门，楼面位置估绘",
    grove: "2021 年 3 月沿海路树带与 2025 年 6 月法学院竣工照片，树冠下墙脚估绘",
    podium:
      "2024 年 10 至 11 月基建处记录南面石头挡墙施工。按 2025 年 6 月竣工照片中的停车坪和分层绿地定位，顶栏为游戏表现",
    cutbank:
      "法学院东南侧按 2025 年航片的施工地块上缘、绿地和旧球场估绘。树带下的栏杆及绿篱连续性待核",
    arts: "艺术学院南侧按 2025 年航片的前坪、转角和邻接楼排估绘，开挖带内的旧线已移至校园一侧，栏杆形式待核",
    foot: "2021 年 3 月白城挡墙下坡脚可见一段条石墙座和黑铁栏，树下收头估绘",
    wicket: "2019 年 9 月及 2021 年 3 月海滨一号西端两根石柱之间的窄铁门",
    seaside:
      "2019 年 9 月及 2021 年 3 月海滨住宅临街面可见方石柱、铁栏环饰和金色尖饰，部分被树冠遮挡",
    barrier: "2019 年 9 月及 2021 年 3 月沿海街景按楼间空隙和石柱定位，横杆为游戏表现",
    ochre: "2019 年 9 月及 2021 年 3 月临街楼面有变化，按后一期黄墙、退台及转角窗示意，背面估绘",
    planted:
      "2019 年 9 月及 2021 年 3 月公交站一侧可见矮绿篱和树带，站棚后侧及近校门处仅能估计栏杆延伸范围",
    woodland: "未标日期街景 · 海滨东区 11 至 21 号北侧巷道的林缘局部可见石墙与绿网",
    wrought:
      "2026 年 6 月 6 日基建处东侧墙座、铁栏照片及周报，转折另据 12 月 23 日学校发布的航拍与山路估绘",
    granite: "2026 年 4 月 18 日、5 月 30 日海韵园二期北侧围墙石材及压顶施工记录",
    hedge: "2026 年 8 月 1 日海韵园二期西北侧绿篱围墙施工记录",
    stadium: "2021 年 3 月演武路转大学路 · 浅色凹槽石柱与尖顶黑铁栏",
    diamond: "2021 年 3 月大学路弯道 · 铁栏下面是斜砌石座",
    avenue: "2021 年 3 月大学路林荫段 · 低石座、深色铁栏，部分被绿篱遮挡",
    terrace: "2021 年 3 月大学路台阶附近 · 横砌石座与深色铁栏",
    cut: "2021 年 3 月大学路高坡 · 石墙上缘有植物覆盖",
    pale: "2021 年 3 月大学路靠白城一侧 · 浅色栏杆",
    ivy: "2017 年 4 月海滨东区道路东侧 · 绿藤覆盖的分层挡墙",
  };
  const outside = wallRuns().map((run, i) => {
    const { x, z, yaw, length, name, frontage } = run;
    const a = (Math.cos(yaw) * length) / 2,
      b = (Math.sin(yaw) * length) / 2;
    const finish = perimeterFinish(run);
    const view = streetViews[finish];
    const east = name === "海韵教学园北段" && z >= 188 && z < 402;
    const base = sources.get(name);
    return line(
      "P" + (i + 1),
      frontage?.name ?? name,
      "perimeter",
      {
        chain: name,
        basis: "园区外缘估绘",
        ...(frontage && name.startsWith("海韵二期")
          ? {
              reference:
                "https://www.openstreetmap.org/way/" +
                (name === "海韵二期沿街" ? 127162237 : 479151628),
            }
          : finish === "grove" || finish === "podium"
            ? { reference: "https://jjc.xmu.edu.cn/info/1021/1516.htm" }
            : east
              ? { reference: "https://news.xmu.edu.cn/info/1003/544552.htm" }
              : ["hedge", "granite"].includes(finish)
                ? { reference: "https://jjc.xmu.edu.cn/info/1301/61291.htm" }
                : {}),
        source: view
          ? base + " · 构造参考 " + view + "，转折和长度为估计"
          : east
            ? base + " · 临街接段按 2026 年 12 月 23 日学校发布的航拍和路缘估绘"
            : base,
        finish: name === "思明西南段" && z > retainingEdge[0][1] ? "临海挡墙" : finishes[finish],
      },
      [
        [x - a, z + b],
        [x + a, z - b],
      ],
    );
  });
  const walls = [...outside, ...streets];
  for (const { properties } of homes)
    Object.assign(properties, wallContext(properties.name, walls));
  return {
    type: "FeatureCollection",
    name: "厦大漫游 · 思明住宅与围墙（游戏估绘）",
    attribution:
      "© OpenStreetMap contributors (ODbL) · 厦门大学地图 · Esri World Imagery · 百度地图与腾讯地图公开视图参照 · 游戏模型估绘",
    features: [...homes, ...outlines.values(), ...walls],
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
