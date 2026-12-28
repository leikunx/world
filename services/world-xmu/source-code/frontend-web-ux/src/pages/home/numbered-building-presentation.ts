import { furongUpperArchives } from "./furong-upper";
import { isUnverifiedBuildingName } from "./numbered-building-name";

type SiteIdentity = { key: string; name: string };
type ExteriorApproach = {
  walk: [number, number];
  look: [number, number];
  pitch: number;
};
type ExteriorReference = {
  displayName: string;
  aliases: readonly string[];
  hint: string;
  locationOnly?: true;
  archiveOnly?: true;
  approach?: ExteriorApproach;
};

const references: Readonly<Partial<Record<string, ExteriorReference>>> = {
  "osm-155906953": {
    displayName: "思明建筑 · 06953",
    aliases: [],
    hint: "游戏中可从草坡看见高墙基和浅色窗墙。只作楼外位置参考，楼名及入口待核。",
    locationOnly: true,
  },
  "osm-152570674": {
    displayName: "思明建筑 · 70674",
    aliases: [],
    hint: "游戏中可从草地看见高挡墙和墙上窗列。只作楼外位置参考，楼名及入口待核。",
    locationOnly: true,
  },
  // West of Mingpei Gymnasium and northeast of Wang Qingming Swimming Hall.
  "osm-1213243560": {
    displayName: "明培体育馆西侧楼外",
    aliases: ["明培馆西侧楼外", "王清明游泳馆东北侧楼外"],
    hint: "游戏中位于明培体育馆西侧、王清明游泳馆东北侧，楼外可见雨棚和深色门。楼名待核。",
  },
  // The model roofs are distinct, and both outlines lie northeast of the same road.
  "osm-409154038": {
    displayName: "演武片区 · 路边红顶楼外",
    aliases: ["路边红顶楼", "演武红顶楼外"],
    hint: "游戏里可在林坡车道旁看到红顶，浅色平顶楼在它西北侧。楼名待核，只作楼外位置参考。",
    locationOnly: true,
  },
  "osm-1110997838": {
    displayName: "红顶楼西北侧 · 浅色平顶楼外",
    aliases: ["演武浅色平顶楼外", "红顶楼西北侧"],
    hint: "游戏里，沿同一段林坡道路可看到红顶楼西北侧的浅色平顶。现有参考点在窗墙和绿篱旁，楼名与正门位置待核。",
    locationOnly: true,
  },
  // Leave room for the shore path and the turn toward Furong 3.
  "osm-156166981": {
    displayName: "逸夫楼东南侧 · 草地窗墙外",
    aliases: ["湖岸草地窗墙", "逸夫楼东南草地"],
    hint: "游戏中可从湖岸步道旁的草地辨认长窗墙。沿湖岸方向走，可接红砖短楼旁的步道。楼名及入口待核。",
    locationOnly: true,
    approach: { walk: [-617, -326], look: [-610, -342], pitch: -0.07 },
  },
  "osm-156166983": {
    displayName: "湖岸步道旁 · 红砖短楼外",
    aliases: ["湖岸红砖短楼", "湖边短楼外"],
    hint: "游戏中，湖岸步道与两扇大窗之间有一小片草地。离开湖岸后可绕浅色窗墙前往芙蓉3。楼名及入口待核。",
    locationOnly: true,
    approach: { walk: [-596, -311], look: [-584, -313], pitch: -0.07 },
  },
  "osm-156166984": {
    displayName: "芙蓉3西南侧 · 草地窗墙外",
    aliases: ["芙蓉三西南草地", "湖岸浅色窗墙"],
    hint: "游戏中的参照点在浅色窗墙与芙蓉3间的草地上，面朝芙蓉3方向。可从这里继续步行到芙蓉3。楼名待核，附近玻璃门的归属未确认。",
    locationOnly: true,
    approach: { walk: [-578, -351], look: [-529.9, -389.1], pitch: -0.11 },
  },
  // On the Lingyun slope, stand back from the retaining walls and corners.
  "osm-560033624": {
    displayName: "凌云3东北侧 · 高挡墙外",
    aliases: ["凌云3东北挡墙", "凌云坡顶蓝窗外"],
    hint: "从凌云3往东北走，游戏里高挡墙上方可见绿篱和蓝窗。可沿楼外草坡折回凌云3一侧。楼名及入口待核。",
    locationOnly: true,
    approach: { walk: [-225, -362], look: [-212, -354], pitch: -0.12 },
  },
  "osm-560033626": {
    displayName: "凌云2东北坡 · 红砖楼外",
    aliases: ["凌云2东北红砖楼", "凌云挡墙红砖楼外"],
    hint: "游戏中，红砖窗墙在挡坡上。由坡地一侧可辨认这栋楼，继续下坡可走向凌云2。楼名及入口待核。",
    locationOnly: true,
    approach: { walk: [-296, -399], look: [-283, -383], pitch: -0.14 },
  },
  "osm-560033627": {
    displayName: "凌云3西北坡 · 浅墙折角外",
    aliases: ["凌云3西北折角", "凌云草坡浅墙"],
    hint: "游戏中，下坡草地与浅色窗墙相邻，从坡上能辨认折角。向凌云2方向可经红砖楼外。楼名及入口待核。",
    locationOnly: true,
    approach: { walk: [-271, -391], look: [-258, -381], pitch: -0.08 },
  },
  "osm-560033629": {
    displayName: "勤业餐厅东侧 · 坡地楼外",
    aliases: ["勤业餐厅东侧楼外", "勤业圆厅后坡"],
    hint: "在游戏坡地上可回看勤业餐厅的圆弧砖墙，转向东南可继续去勤业1-3。楼名及入口待核。",
    locationOnly: true,
    approach: { walk: [-426, -423.5], look: [-462, -411], pitch: -0.06 },
  },
  "osm-560035889": {
    displayName: "凌云4东侧 · 弯道路口",
    aliases: ["凌云4东侧弯道", "凌云自行车栏东侧"],
    hint: "从凌云4沿自行车旁的栏杆绕上来，游戏路口可见短挑檐和暗玻璃。沿弯道可继续去凌云7。楼名及通行待核。",
    locationOnly: true,
    approach: { walk: [-302, -571], look: [-292, -565], pitch: -0.07 },
  },
  "osm-560033586": {
    displayName: "新闻楼东侧 · 坡地红墙外",
    aliases: ["坡地红墙外"],
    hint: "游戏中可从新闻楼东侧的草坡辨认红墙和低窗。仅作楼外考据参考，楼名及入口待核。",
    locationOnly: true,
    archiveOnly: true,
    approach: { walk: [-367.5, 74.1], look: [-362.9, 73.6], pitch: -0.09 },
  },
  "osm-560033604": {
    displayName: "石井坡地 · 红墙转角外",
    aliases: ["石井坡地红墙", "红墙转角外"],
    hint: "游戏中可从石井坡地辨认两楼夹缝旁的红墙转角。这里只作楼外考据参考，楼名及入口待核。",
    locationOnly: true,
    archiveOnly: true,
    approach: { walk: [-154.8, -46.7], look: [-148.45, -44], pitch: -0.09 },
  },
  "osm-560033608": {
    displayName: "芙蓉坡地 · 高挡墙外",
    aliases: ["芙蓉坡地高挡墙", "芙蓉高挡墙外"],
    hint: "游戏中可从芙蓉隧道西口附近的草坡辨认高挡墙和上方窗列。站位在墙外，楼名及入口待核。",
    locationOnly: true,
    archiveOnly: true,
    approach: { walk: [-204.5, -94.6], look: [-194.55, -96.6], pitch: -0.19 },
  },
  ...furongUpperArchives,
  "osm-1587334105": {
    displayName: "棒垒球场外的红顶楼",
    aliases: ["棒垒球场红顶楼", "棒垒球场外红顶楼", "红顶楼外"],
    hint: "游戏中，棒垒球场外围的草坡上可见米色外墙和红色屋檐。楼名及入口待核。地图可选「在此步行」从楼外开始。",
  },
  "osm-560033616": {
    displayName: "东苑路 · 矮挡墙窗列外",
    aliases: ["东苑路矮挡墙", "东苑路红砖窗列"],
    hint: "在综合楼与东苑餐厅图签之间，从路边可看见矮挡墙、绿篱和红砖窗列。楼名及入口待核。",
    locationOnly: true,
    approach: { walk: [-323, -202], look: [-311.9, -206.1], pitch: -0.12 },
  },
};

export function numberedBuildingReference(site: SiteIdentity) {
  const reference = references[site.key];
  return reference && isUnverifiedBuildingName(site) ? reference : undefined;
}

export function isLocationOnlyNumberedBuilding(site: SiteIdentity) {
  return numberedBuildingReference(site)?.locationOnly === true;
}

export function isArchivalNumberedBuilding(site: SiteIdentity) {
  return numberedBuildingReference(site)?.archiveOnly === true;
}

export function passportSiteName(site: SiteIdentity) {
  return numberedBuildingReference(site)?.displayName ?? site.name;
}

export function numberedBuildingLocation(site: SiteIdentity) {
  if (!isUnverifiedBuildingName(site)) return undefined;
  return numberedBuildingReference(site)?.displayName ?? site.name.slice(0, 2) + "片区楼外";
}

export function passportCollection<T extends SiteIdentity>(
  sites: readonly T[],
  marks: ReadonlyMap<string, unknown> | ReadonlySet<string>,
) {
  const main: T[] = [];
  const references: T[] = [];
  let mainCollected = 0;
  let referenceCollected = 0;
  for (const site of sites) {
    if (isUnverifiedBuildingName(site)) {
      references.push(site);
      if (marks.has(site.key)) referenceCollected++;
    } else {
      main.push(site);
      if (marks.has(site.key)) mainCollected++;
    }
  }
  return { main, references, mainCollected, referenceCollected };
}
