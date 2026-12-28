import { haiyunWestVisits, haiyunWestTarget } from "./haiyun-west-visits";
import { haiyunWestArchiveReference, haiyunWestDescription } from "./haiyun-west-descriptions";
import { haiyunEdgeApproach } from "./haiyun-edge-stops";
import {
  softwareDirectoryPlaces,
  softwareDirectoryTarget,
  softwareParkRestaurant,
} from "./software-directory";
import {
  haiyunEastDescription,
  haiyunEastApproach,
  haiyunEastDirectionNote,
  haiyunEastTarget,
} from "./haiyun-east-descriptions";
import { haiyunEastStops } from "./haiyun-east-stops";
import { haiyunCampusGateAddress, haiyunCampusGateTarget } from "./haiyun-campus-gate";
import { haiyunAcademicAddress, haiyunAcademicTarget } from "./haiyun-academic-address";
import {
  haiyunBlockReference,
  haiyunBlockApproach,
  haiyunBlockTarget,
} from "./haiyun-block-presentation";
import { haiyunLibraryPlace, libraryAddressPlace, libraryAddressTarget } from "./library-address";
import { haiyunWingPlace, haiyunWingPlaces, haiyunWingTarget } from "./haiyun-wings";
import {
  haiyunDiningAddress,
  haiyunDiningTarget,
  canonicalHaiyunDiningKey,
} from "./haiyun-dining-address";
import { haiyunServiceHistory } from "./haiyun-services";
import {
  teachingArchPlace,
  teachingAddressPlace,
  teachingAddressTarget,
  haiyunMeetingKeys,
} from "./teaching-addresses";
import { haiyunAddressPlaces, haiyunAddressPlace, haiyunAddressTarget } from "./haiyun-addresses";
import { northPlaces, northTarget } from "./north-directory";
import { collegeThresholdVisit } from "./college-thresholds";
import { furongHomeVisit } from "./furong-homes";
import { nanguangHomeVisit } from "./nanguang-homes";
import { southSchoolVisit } from "./south-school-fronts";
import { tunnelDirectoryStops, tunnelDirectoryStop, furongTunnelKey } from "./tunnel-directory";
import { tunnelFacilityCard, tunnelCafeHistory } from "./tunnel-facilities";
import { haiyunStudentStop } from "./haiyun-student-stop";
import { sanjiaPlazaPlace } from "./sanjia-plaza";
import { nanguangTrailPlaces } from "./nanguang-trail";
import {
  nanguangParcelReference,
  nanguangRestroomReference,
  nanguangRestroomExterior,
} from "./nanguang-services";
import { furongOneKey, furongOneDoor } from "./furong-one";
import { lianxingStairVisit } from "./lianxing-approach";
import { fengyuArrival } from "./fengyu-arrivals";
import { chowFrame, chowInstitute, chowTour, wiseInstitute } from "./chow-institute";
import { lingyunDiningExterior, lingyunDiningReference } from "./lingyun-services";
import { furongGroupPlace, furongPlazaPlaces } from "./furong-plaza";
import { dongyuanVisit } from "./dongyuan-fronts";
import { dongyuanCourtPlace } from "./dongyuan-court";
import { lingyunStreetMeetingPlace } from "./lingyun-gates";
import { dongyuanUnicomReference, dongyuanUnicomExterior } from "./dongyuan-services";
import { ziqinCafeHistory } from "./ziqin-cafe";
import { yingxueCafeHistory } from "./yingxue-cafe";
import {
  qinyeVisit,
  qinyeStairKey,
  qinyeStairVisit,
  qinyeRestroomKey,
  qinyeKey,
  qinyeDiningKey,
} from "./qinye-front";
import { economicsVisit } from "./economics-front";
import { westMailboxRestroom, westParcelStatus } from "./west-mail-services";
import {
  numberedBuildingReference,
  isLocationOnlyNumberedBuilding,
} from "./numbered-building-presentation";
import { qunxianGateApproach } from "./qunxian-passage";
import { aedArea } from "./aed-areas";
import { isUnverifiedBuildingName } from "./numbered-building-name";
import {
  chemistryBuildingOrder,
  chemistryQueries,
  eaCoffeeHistory,
  lingyunParkingApproach,
} from "./campus-search-context";
import { communityServiceReferences } from "./community-services";
import { hostFacility } from "./host-facility";
import { districtFronts } from "./district-fronts";
import { useDistrictFronts, exteriorVisit } from "./outdoor-visit";
import { wulaoTrailhead } from "./wulao-guide";
import { supplementaryPlaces } from "./directory-landmarks";
import { nanputuoStop } from "./nanputuo-stop";
import { nearbyFacility, cafeReferences } from "./nearby-facilities";
import { museumWalk } from "./museum-approach";
import { entranceView } from "./arts-plan";
import { arcadeVisit } from "./furong-plan";
import { furongEastGatePlace } from "./furong-east-gate";
import { canonicalFurongPlaceKey, furongFacilityCard } from "./furong-facilities";
import { furongStorefront, furongStorefronts } from "./furong-storefront-plan";
import { campusBank, campusMarket, shopEntrance, lessonEntrance } from "./public-places";
import { stairVisit } from "./stair-starts";
import records from "../../../../../data/survey/xmu-map/places.json" with { type: "json" };
import { eastKey, eastSlope, eastWalk } from "./east-slope";
import { atDining, gardenVisit } from "./dining-tour";
import { atStation } from "./station-tour";
import { museumStops, museumVisit } from "./museum-tour";
import { teachingAliases } from "./zengcuoan-plan";
import { haibinHomes, homeEntrance, homeName } from "./haibin-lots";
import { residenceArrival, residencePorch } from "./residence-arrivals";
import { haibinArrival, haibinDorms } from "./haibin-rows";
import { housingScene, housingWalk } from "./haiyun-housing";
import {
  apartmentWings,
  apartmentNumbers,
  diningCourts,
  staffPlan,
  apartmentGate,
} from "./east-plan";
import { lawVisit } from "./law-courts-plan";
import { yanwuVisit } from "./yanwu-plan";
import { fieldVisits } from "./field-trip";
import { sportScenes } from "./sport-scenes";
import { dockHeading, dockOrigin } from "./training-dock";
import type { Point, WalkTarget } from "./game";
import { zuyingEntrance } from "./building-approach";
import { chenWalk, songenWalk, songenTower } from "./atlas";

export type Place = Point & {
  key: string;
  name: string;
  kind: string;
  walk: number[];
  // Face an entrance when the official pin is over another part of the complex.
  look?: number[];
  // A shared outdoor junction may serve several buildings. The direct
  // walking start can still face a specific entrance or accessible ramp.
  junction?: { stop: Point; direct: string; route: string };
  pitch?: number;
  aliases?: string[];
  displayName?: string;
  access?: { label: string; hint: string };
  origin?: { label: string; url: string };
  view?: string;
  order?: number;
  noStamp?: boolean;
  sourceOnly?: boolean;
  related?: { key: string; label: string };
  additionalOrigin?: { label: string; url: string };
};
// IAEC identifies these as the overseas education centre and residences.
// Keep the map's own names, IDs and coordinates intact.
const localNames: Record<string, string[]> = {
  ...Object.fromEntries(sportScenes.map((p) => [p.site, p.aliases])),
  b389702: ["上弦场单杠", "上弦场双杠", "上弦场球门", "上弦场器械区", "肋木", "攀爬梯"],
  b385228: ["演武场球门", "演武场看台", "演武场跑道"],
  b382415: ["科艺中心", "恩明楼"],
  b389962: ["芙蓉小吃城"],
  b390034: teachingAliases,
  b382456: ["南光六底层", "南光六连廊"],
  b382452: ["南光五号楼", "国际学生公寓五号楼", "外国留学生宿舍五号楼", "留学生公寓五号楼"],
  b382454: ["南光四号楼", "国际学生公寓四号楼", "外国留学生宿舍四号楼", "留学生公寓四号楼"],
};
const haibinNames = new Map(haibinHomes.map((home) => [homeName(home[0]), home]));
// Keep the school's original pin in the survey file. For the playable
// directory use the roof and uphill approach registered against the aerial.
const furongPhoto = {
  label: "校方实拍 · 2025",
  url: "https://hqjt.xmu.edu.cn/info/1023/273572.htm",
};
function playable(p: Place): Place {
  const record = furongFacilityCard(p.key) ?? tunnelFacilityCard(p.key);
  if (record) return { ...p, ...record };
  const front = furongStorefront(p.key);
  if (front)
    return {
      ...p,
      name: front.name,
      aliases: [...front.aliases],
      walk: front.walk,
      look: front.look,
      pitch: front.pitch,
      noStamp: true,
      access: { label: front.label, hint: front.description },
      ...(publicMap(p) ? { additionalOrigin: furongPhoto } : { origin: furongPhoto }),
    };
  if (p.key === nanguangParcelReference.key) return { ...p, ...nanguangParcelReference };
  if (p.key === nanguangRestroomReference.key) return { ...p, ...nanguangRestroomReference };
  if (p.key === furongOneKey) return { ...p, ...furongOneDoor };
  if (p.key === dongyuanUnicomReference.key) return { ...p, ...dongyuanUnicomReference };
  if (p.key === qinyeKey || p.key === qinyeDiningKey)
    return { ...p, ...qinyeVisit(p.key), aliases: [...(p.aliases ?? []), "勤业食堂"] };
  const economics = economicsVisit(p.key);
  if (economics)
    return {
      ...p,
      ...economics,
      aliases: [
        ...(p.aliases ?? []).filter((name) => name !== chowInstitute.name),
        ...wiseInstitute.aliases,
      ],
    };
  if (p.key === "b389900") {
    const { look, point, pitch } = entranceView;
    return {
      ...p,
      // The surveyed pin is in the open courtyard. Put the playable
      // building marker on the A wing (417, north frame 4, −11.63).
      x: 480.5929,
      z: 374.7467,
      walk: [point.x, point.z],
      look: [look.x, look.z],
      pitch,
      view: "?college=art",
      aliases: [
        "艺楼",
        "艺术广场",
        "艺术学院西院",
        "艺术学院琴房",
        "艺术学院天台",
        "汉森观海咖啡厅",
        "李成义·张治华音乐厅",
      ],
    };
  }
  if (p.key === "b392867") {
    const { point, look } = qunxianGateApproach.inside;
    return {
      ...p,
      walk: [point.x, point.z],
      look: [look.x, look.z],
      pitch: -0.12,
      access: { label: "校内 · 侧通道", hint: "面向红棚，沿地砖箭头走过围带，绕过花盆到街边。" },
    };
  }
  const area = aedArea(p.key);
  if (area) return { ...p, noStamp: true, access: { label: area.label, hint: area.hint } };
  const facility = nearbyFacility(p.key);
  if (facility)
    return {
      ...p,
      ...(p.key === qinyeRestroomKey ? qinyeVisit(p.key) : {}),
      aliases: [...(p.aliases ?? []), ...facility.aliases],
      access: { label: facility.label, hint: facility.hint },
      ...(p.key === westMailboxRestroom.key ? westMailboxRestroom.directory : {}),
    };
  const dining =
    p.key === "b390040" || p.key === "p389991"
      ? diningCourts[0]
      : p.key === "b390043" || p.key === "p389992"
        ? diningCourts[1]
        : undefined;
  if (dining) {
    const dx = dining.x - dining.sourceX,
      dz = dining.z - dining.sourceZ;
    return { ...p, x: p.x + dx, z: p.z + dz, walk: [p.walk[0]! + dx, p.walk[1]! + dz] };
  }
  // The AED record retains the university map coordinates. The only
  // walk action on its card is to the host building's exterior.
  if (p.key === "p395595") {
    const host = apartmentVisits.find((visit) => visit.key === "haiyun-16")!;
    return { ...p, walk: host.walk, look: host.look, pitch: host.pitch };
  }
  // Leave the university pin in place. Its old walk point is 0.70 m
  // from the wall of the south wing, inside the route planner's margin.
  if (p.key === "p1585153") {
    const yaw = apartmentWings[apartmentNumbers.indexOf(6)]![2];
    return { ...p, walk: [p.walk[0]! + Math.sin(yaw), p.walk[1]! + Math.cos(yaw)] };
  }
  if (p.key === "b392915") {
    const { x, z, yaw } = apartmentGate;
    return { ...p, x, z, walk: [x + 4 * Math.sin(yaw), z + 4 * Math.cos(yaw)], look: [x, z] };
  }
  // The survey walk point is inside the closed courtyard. Use the same
  // lakeside forecourt as the numbered stop, retaining the original pin.
  if (p.key === "b377588") {
    const [x, z, yaw, pitch] = songenWalk;
    return {
      ...p,
      walk: [x, z],
      pitch,
      look: [x + Math.sin(yaw), z - Math.cos(yaw)],
      access: {
        label: "楼外参观",
        hint: "从湖畔广场上正阶，可沿两侧门廊参观。游戏内大厅暂未开放。",
      },
    };
  }
  if (p.key === "p390046")
    return {
      ...p,
      // Face the building from the street, without implying a usable door.
      look: [songenTower.x, songenTower.z],
      pitch: -0.24,
      access: {
        label: "颂恩楼外",
        hint: "游戏导航仅到颂恩楼外，室内暂未开放。打卡计入颂恩楼，可继续步行到前庭。",
      },
    };
  if (p.key === "b382419")
    return {
      ...p,
      ...zuyingEntrance,
      access: {
        label: "仅外观",
        hint: "可从正阶看祖营楼门牌，游戏内玻璃门不通行。想进教室可到钟铭选楼。",
      },
    };
  const arrival = residenceArrival(p.key);
  if (arrival) p = { ...p, ...arrival };
  const row = haibinArrival(p.key);
  if (row) return { ...p, ...row, pitch: -0.24 };
  if (p.key === "s389684")
    return {
      ...p,
      walk: [chenWalk.x, chenWalk.z],
      pitch: chenWalk.pitch,
      look: [chenWalk.x + Math.sin(chenWalk.yaw), chenWalk.z - Math.cos(chenWalk.yaw)],
      view: "?place=陈嘉庚铜像&angle=6",
    };
  const furongResidence = furongHomeVisit(p.key);
  const approach =
    furongResidence ??
    collegeThresholdVisit(p.key) ??
    nanguangHomeVisit(p.key) ??
    southSchoolVisit(p.key);
  if (approach) {
    const { walk, look, pitch, access } = approach;
    return {
      ...p,
      walk,
      look,
      pitch,
      access,
      aliases: [
        ...(p.aliases ?? []),
        ...(localNames[p.key] ?? []),
        ...(furongResidence ? (shopEntrance(p.key)?.aliases ?? []) : []),
      ],
    };
  }
  const entry = shopEntrance(p.key) ?? lessonEntrance(p.key) ?? arcadeVisit(p.key);
  if (entry)
    return {
      ...p,
      ...entry,
      ...(arrival && residencePorch(p.key) ? arrival : {}),
      ...(residencePorch(p.key) ? { access: residencePorch(p.key) } : {}),
      aliases: [...new Set([...(p.aliases ?? []), ...entry.aliases])],
    };
  if (p.kind === "交通") return atStation(p);
  const stair = stairVisit(p.key);
  if (stair) p = { ...p, ...stair };
  if (p.key === "b382436") p = { ...p, ...lianxingStairVisit };
  if (p.key === "b382408") {
    // The western arrival is on the public road by the middle side door.
    // Keep its approach from the field and face the side door.
    p = { ...p, view: "?scene=jiannan-inside", look: [-741.631, -10.594] };
  }
  if (p.key === "b382472") p = { ...p, view: "?scene=ziqin-corner" };
  if (p.key === eastKey)
    return {
      ...p,
      walk: [eastWalk.x, eastWalk.z],
      look: [458, 280],
      aliases: eastSlope.aliases!.filter((n) => n !== p.name),
      view: "?scene=" + eastSlope.id,
    };
  const home = haibinNames.get(p.name);
  if (home) {
    const [n, x, z] = home;
    if (n === 206) return { ...p, x, z, walk: homeEntrance(home), pitch: -0.24 };
    const aliases =
      n > 100
        ? ["博后公寓" + (n - 100)]
        : ["海滨小区" + n + "号楼", ...(n === 16 ? ["海滨小区", "海滨教工住宅"] : [])];
    return {
      ...p,
      x,
      z,
      walk: homeEntrance(home),
      aliases: [...(p.aliases ?? []), ...aliases],
      view: "?scene=haibin-residences",
    };
  }
  const museum = museumStops.find((m) => m.site === p.key);
  if (museum) {
    const [x, , z, u, , v] = museum.views[0];
    return {
      ...p,
      aliases: [...new Set([...(p.aliases ?? []), ...museum.aliases])],
      view: p.view ?? museumVisit(p.key),
      ...(!p.view ? { walk: [x, z], look: [u, v] } : {}),
    };
  }
  return localNames[p.key] ? { ...p, aliases: [...(p.aliases ?? []), ...localNames[p.key]!] } : p;
}

// The Furong Road entrance is separate from the recorded AED on the west side.
const sideStairs = stairVisit("science-side")!;
// A number identifies a court. Index each once, regardless of how many
// wings it has. Use the front steps as the bearing for the exterior stop.
export const apartmentVisits: Place[] = Array.from(new Set(apartmentNumbers))
  .sort((a, b) => a - b)
  .map((n) => {
    const [x, z, yaw, , d] = apartmentWings[apartmentNumbers.indexOf(n)]!;
    const at = (v: number) => [x + Math.sin(yaw) * v, z + Math.cos(yaw) * v];
    // On the shorter approaches the opposite porch or an arcade pier
    // would fill the camera. Sight across the landing below the sign.
    const setback = n === 7 || n === 16 || n === 18 ? 4.75 : 6;
    return {
      key: "haiyun-" + n,
      name: "海韵学生公寓" + n + "号楼",
      kind: "居住",
      x,
      z,
      walk: at(d / 2 + setback),
      look: at(d / 2),
      pitch: 0.015,
      aliases: [
        "海韵" + n,
        "海韵" + n + "栋",
        "曾厝垵学生公寓" + n + "号楼",
        "学生公寓" + n + "栋",
      ],
      origin: { label: "公寓区估绘", url: "https://www.openstreetmap.org/way/1587334090" },
    };
  });

export const campusPlaces: Place[] = [
  ...records
    .map(playable)
    .map(atDining)
    .map((p) => haiyunDiningAddress(p) ?? p),
  ...haibinDorms,
  ...apartmentVisits,
  gardenVisit,
  {
    key: "science-side",
    name: "科艺中心侧梯",
    kind: "文化",
    x: sideStairs.look[0]!,
    z: sideStairs.look[1]!,
    ...sideStairs,
    aliases: ["科艺中心南梯", "芙蓉路侧梯"],
    origin: { label: "校图楼宇", url: "https://map.xmu.edu.cn/#/detail/fireBound/382415" },
    view: "?place=科学艺术中心 · 二楼侧梯",
  },
  ...fieldVisits,
  yanwuVisit,
  lawVisit,
  {
    key: "haiyun-housing",
    name: housingScene.name,
    kind: "居住",
    aliases: housingScene.aliases!,
    x: staffPlan[2]![0],
    z: staffPlan[2]![1],
    walk: housingWalk,
    origin: { label: "OSM", url: "https://www.openstreetmap.org/way/1587393253" },
    view: "?scene=" + housingScene.id,
  },
  {
    key: "climbing",
    name: "攀岩基地",
    kind: "运动",
    x: -260,
    z: -766,
    walk: [-243.5, -761.1],
    aliases: ["思源谷攀岩场", "攀岩墙", "攀岩中心", "攀岩场", "厦大攀岩基地"],
    origin: { label: "体育教学部", url: "https://tyjxb.xmu.edu.cn/info/1050/1520.htm" },
    view: "?scene=climbing",
  },
  {
    key: "watersports",
    name: "水上运动中心",
    aliases: ["水上训练基地", "情人谷水上训练基地", "水上运动基地"],
    kind: "运动",
    x: dockOrigin.x + Math.sin(dockHeading) * 8,
    z: dockOrigin.z - Math.cos(dockHeading) * 8,
    walk: [dockOrigin.x, dockOrigin.z],
    order: 4,
    view: "?place=情人谷水上训练基地",
  },
];

// Museum doorways and anonymous footprints are pedestrian destinations.
// Keep the surveyed coordinates and the existing passport catchments intact.
function directoryEntry(p: Place): Place {
  if (p.key === furongTunnelKey)
    return {
      ...p,
      access: { label: "两端出入口与洞内看画", hint: "芙蓉餐厅在西口，海韵园在东口。选一处会合。" },
    };
  if (
    nanguangHomeVisit(p.key) ||
    southSchoolVisit(p.key) ||
    campusBank(p.key) ||
    campusMarket(p.key) ||
    furongStorefront(p.key) ||
    collegeThresholdVisit(p.key) ||
    furongHomeVisit(p.key) ||
    p.sourceOnly ||
    p.key === nanguangRestroomReference.key ||
    p.key === furongOneKey ||
    p.key === "b382436"
  )
    return p;
  const frontStop = fengyuArrival(p.key);
  if (frontStop) {
    const { walk, look, pitch, access } = frontStop;
    return { ...p, walk, look, pitch, access };
  }
  const east = dongyuanVisit(p.key);
  if (east) {
    const { walk, look, pitch, access } = east;
    return { ...p, walk, look, pitch, access };
  }
  if (p.key === "b382413")
    return {
      ...p,
      look: [-834, -448],
      pitch: -0.13,
      aliases: [...(p.aliases ?? []), "图书馆总馆", "思明校区图书馆总馆", "图书馆南门"],
      access: { label: "正门外", hint: "可登正阶参观拱廊，游戏内暂未开放阅览室。" },
    };
  if (p.key === "b392865")
    return {
      ...p,
      walk: [-756.2, -518.76],
      look: [p.x, p.z],
      pitch: -0.16,
      access: { label: "校门外", hint: "沿步道穿过门洞进入校园。" },
    };
  const nearby = numberedBuildingReference(p);
  if (nearby)
    return {
      ...p,
      ...nearby.approach,
      ...haiyunEdgeApproach(p.key),
      displayName: nearby.displayName,
      access: { label: nearby.label ?? "楼外记录 · 楼名待核", hint: nearby.hint },
      aliases: [...(p.aliases ?? []), ...nearby.aliases],
      noStamp: true,
    };
  const ref = hostFacility(p.key);
  if (ref) {
    const host = exteriorVisit(ref.hostKey);
    if (host)
      return {
        ...p,
        walk: host.walk,
        look: host.look,
        pitch: host.pitch,
        aliases: [...new Set([...(p.aliases ?? []), ...ref.aliases])],
        access: { label: ref.label, hint: ref.hint },
        noStamp: true,
      };
  }
  const front = exteriorVisit(p.key);
  if (front)
    return {
      ...p,
      ...front,
      ...(residencePorch(p.key) ? { access: residencePorch(p.key) } : {}),
      ...(chemistryBuildingOrder.has(p.key) && { noStamp: true }),
    };
  const stop = museumWalk(p.key);
  if (!stop) return p;
  const museum = museumStops.find((entry) => entry.site === p.key)!;
  return {
    ...p,
    displayName: museum.name + " · " + p.name,
    walk: [stop.x, stop.z],
    look: [stop.entrance.x, stop.entrance.z],
    access: {
      label: "外观参观",
      hint: "门前可查看展馆导览，游戏内未开放展厅。" + museum.aliases.at(-1) + "也在这栋楼。",
    },
  };
}
// These model footprints already have passport keys. Expose them in the
// directory with the same map pins and the verified exterior walking points.
const haiyunExteriorPlaces: Place[] = (
  [
    ["seaside-N10", "海韵街区 · N10", 768, 462],
    ["seaside-N11", "海韵街区 · N11", 720, 505],
    ["east-1", "海韵教学区 · 2", 906, 486],
    ["east-3", "海韵教学区 · 4", 840, 472],
    ["east-5", "海韵教学区 · 6", 778, 400],
  ] as const
).map(([key, name, x, z]) => ({ key, name, x, z, kind: "楼宇", walk: [x, z] }));

useDistrictFronts(districtFronts);
export const directoryPlaces: Place[] = [
  ...campusPlaces
    .filter(
      (p) => canonicalFurongPlaceKey(p.key) === p.key && canonicalHaiyunDiningKey(p.key) === p.key,
    )
    .map(directoryEntry),
  ...furongStorefronts
    .filter((front) => !campusPlaces.some((p) => p.key === front.key))
    .map((front) =>
      playable({
        key: front.key,
        name: front.name,
        kind: "餐饮",
        x: front.look[0],
        z: front.look[1],
        walk: front.walk,
      }),
    ),
  furongEastGatePlace,
  ...tunnelDirectoryStops,
  {
    ...haiyunStudentStop,
    displayName: "海韵学生公寓生活区",
    kind: "宿舍",
    aliases: ["学生公寓生活区", "海韵学生公寓生活区", "学生公寓主入口", "曾厝垵北路主入口"],
    walk: [haiyunStudentStop.x, haiyunStudentStop.z],
    look: [haiyunStudentStop.entrance.x, haiyunStudentStop.entrance.z],
    access: {
      label: "生活区 · 主入口外",
      hint: haiyunStudentStop.arrivalHint + "。双塔和屋顶题字在院内教学楼，海韵北区为教工住宅。",
    },
    origin: { label: "厦大校图", url: "https://map.xmu.edu.cn/#/detail/fireBound/392915" },
    view: "?scene=haiyun-courts&angle=3",
  },
  sanjiaPlazaPlace,
  ...nanguangTrailPlaces,
  wulaoTrailhead,
  lingyunStreetMeetingPlace,
  dongyuanCourtPlace,
  furongGroupPlace,
  ...furongPlazaPlaces,
  {
    ...chowInstitute,
    kind: "楼宇",
    x: chowFrame[0],
    z: chowFrame[1],
    noStamp: true,
    view: "?college=chow",
    origin: { label: "经济研究院", url: chowTour.source },
  },
  {
    key: qinyeStairKey,
    name: "勤业餐厅外梯",
    kind: "餐饮",
    x: qinyeStairVisit.look[0],
    z: qinyeStairVisit.look[1],
    ...qinyeStairVisit,
    noStamp: true,
    aliases: ["勤业餐厅侧梯", "勤业餐厅右侧外梯", "勤业食堂楼梯", "勤业外梯"],
    origin: { label: "校图楼宇", url: "https://map.xmu.edu.cn/#/detail/fireBound/382489" },
  },
  ...supplementaryPlaces.map((p) => (numberedBuildingReference(p) ? directoryEntry(p) : p)),
  ...haiyunExteriorPlaces,
  ...haiyunWestVisits.map(
    ({ key, x, z, description, approach }): Place => ({
      key,
      x,
      z,
      kind: "楼宇",
      name: description.displayName,
      aliases: [...description.aliases],
      access: description.access,
      ...approach,
    }),
  ),
  ...softwareDirectoryPlaces,
  ...haiyunEastStops.map(({ key, door }): Place => {
    const ref = haiyunEastDescription(key)!;
    return {
      key,
      name: ref.displayName,
      kind: "楼宇",
      x: door.x,
      z: door.z,
      aliases: [...ref.aliases],
      access: ref.access,
      ...haiyunEastApproach(key)!,
    };
  }),
  ...districtFronts.gates,
  nanputuoStop,
  ...haiyunAddressPlaces,
  teachingArchPlace,
  haiyunLibraryPlace,
  ...haiyunWingPlaces,
  ...northPlaces,
].map((p: Place) => {
  if (p.key === haiyunWestArchiveReference.key) {
    const { aliases, hint } = haiyunWestArchiveReference;
    return {
      ...p,
      aliases: [...new Set([...(p.aliases ?? []), ...aliases])],
      access: {
        label: p.access?.label ?? "楼外参照",
        hint: (p.access?.hint ?? "") + hint,
      },
    };
  }
  if (haiyunWestDescription(p.key)) return p;
  const academic = haiyunCampusGateAddress(p) ?? haiyunAcademicAddress(p);
  if (academic) return academic;
  const note = haiyunEastDirectionNote(p.key);
  if (note) return { ...p, access: { label: p.access?.label ?? "楼外参照", hint: note } };
  const ref = haiyunBlockReference(p.key);
  if (ref)
    return {
      ...p,
      ...haiyunBlockApproach(p.key),
      displayName: ref.displayName,
      access: ref.access,
      aliases: [...new Set([...(p.aliases ?? []), ...ref.aliases])],
    };
  const entry = teachingAddressPlace(p) ?? haiyunAddressPlace(p) ?? p;
  return libraryAddressPlace(entry) ?? haiyunWingPlace(entry) ?? entry;
});

export function walkStart(p: Place) {
  const x = p.walk[0]!,
    z = p.walk[1]!,
    [u, v] = p.look ?? [p.x, p.z];
  return { x, z, yaw: Math.atan2(u! - x, z - v!) };
}

// The map and passport share the same pedestrian destination. A junction
// ends the guided portion, while a direct visit starts at the actual door.
export function walkTarget(p: Place, direct = false): WalkTarget {
  const teaching =
    softwareDirectoryTarget(p.key) ??
    haiyunEastTarget(p.key) ??
    haiyunWestTarget(p.key) ??
    haiyunCampusGateTarget(p.key) ??
    haiyunAcademicTarget(p) ??
    haiyunBlockTarget(p.key) ??
    teachingAddressTarget(p) ??
    libraryAddressTarget(p) ??
    haiyunWingTarget(p) ??
    haiyunDiningTarget(p.key);
  if (teaching) return teaching;
  const housing = northTarget(p.key) ?? haiyunAddressTarget(p);
  if (housing) return housing;
  if (p.key === haiyunStudentStop.key) return { ...haiyunStudentStop };
  const tunnel = tunnelDirectoryStop(p.key);
  if (tunnel)
    return {
      key: tunnel.key,
      name: tunnel.name,
      x: tunnel.walk[0],
      z: tunnel.walk[1],
      entrance: { x: tunnel.look[0], z: tunnel.look[1] },
      pitch: tunnel.pitch,
      surface: tunnel.surface,
      arrivalHint: tunnel.access.hint,
    };
  if (p.key === nanguangRestroomReference.key) return { ...nanguangRestroomExterior };
  if (p.key === dongyuanUnicomReference.key) return { ...dongyuanUnicomExterior };
  if (p.key === lingyunDiningReference.key) return { ...lingyunDiningExterior };
  if (!p.displayName) p = directoryEntry(p);
  const start = walkStart(p);
  const hosted = hostFacility(p.key);
  const facility = hosted ?? nearbyFacility(p.key);
  const stop = direct ? undefined : p.junction?.stop;
  const numbered = isUnverifiedBuildingName(p);
  const bank = campusBank(p.key) ?? campusMarket(p.key);
  // Keep the original south bank's shared porch target on the same axis.
  const entrance =
    bank && (!stop || bank.key !== "p389957")
      ? { x: bank.door[0], z: bank.door[1] }
      : stop
        ? start
        : p.key === "b377588"
          ? songenTower
          : !numbered && (p.access || p.key === "p389932") && p.look
            ? { x: p.look[0]!, z: p.look[1]! }
            : undefined;
  return {
    x: stop?.x ?? start.x,
    z: stop?.z ?? start.z,
    name: p.displayName ?? p.name,
    key: p.key,
    reference: furongStorefront(p.key)
      ? { label: p.name, hint: "历史门面，仅供外观参照，营业情况待核。", hideStamp: true }
      : facility && {
          label: facility.arrivalLabel,
          hint: facility.arrivalHint,
          ...(hosted ? { hostKey: hosted.hostKey } : {}),
          ...(p.key === qinyeRestroomKey ? { hideStamp: true } : {}),
        },
    entrance,
    outlineCenter: numbered ? { x: p.x, z: p.z } : undefined,
    lookAt: numbered && p.look ? { x: p.look[0]!, z: p.look[1]! } : undefined,
    arrivalHint:
      p.key === sanjiaPlazaPlace.key ||
      nanguangTrailPlaces.some(({ key }) => key === p.key) ||
      p.key === furongOneKey ||
      p.key === "b382436" ||
      p.key === "b382450" ||
      p.key === "p389981" ||
      bank ||
      p.key === furongEastGatePlace.key ||
      collegeThresholdVisit(p.key) ||
      furongHomeVisit(p.key) ||
      fengyuArrival(p.key) ||
      nanguangHomeVisit(p.key) ||
      southSchoolVisit(p.key) ||
      (numbered && p.look) ||
      qinyeVisit(p.key) ||
      residencePorch(p.key) ||
      dongyuanVisit(p.key) ||
      p.key === dongyuanCourtPlace.key ||
      p.key === lingyunStreetMeetingPlace.key ||
      p.key === furongGroupPlace.key ||
      furongPlazaPlaces.some(({ key }) => key === p.key) ||
      p.key === chowInstitute.key
        ? p.access?.hint
        : undefined,
    pitch:
      furongHomeVisit(p.key)?.pitch ??
      collegeThresholdVisit(p.key)?.pitch ??
      nanguangHomeVisit(p.key)?.pitch ??
      southSchoolVisit(p.key)?.pitch ??
      p.pitch,
    outside: p.key === "p390046" ? p.access?.label : undefined,
  };
}

export function publicMap(p: Place) {
  const route = p.key.startsWith("b")
    ? "detail/fireBound"
    : p.key.startsWith("s")
      ? "detail/scenery"
      : "poi/detail/poi";
  const id = p.key.match(/^[bsp](\d+)/)?.[1];
  return id ? "https://map.xmu.edu.cn/#/" + route + "/" + id : undefined;
}
const digits = "〇一二三四五六七八九";
function normalized(s: string) {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/厦门大学|厦大/g, "")
    .replace(/号楼|[、·()\s\-]/g, "")
    .replace(/(一|二)?十([一二三四五六七八九])?/g, (_, decade, unit) =>
      String((decade === "二" ? 20 : 10) + (unit ? digits.indexOf(unit) : 0)),
    )
    .replace(/[〇一二三四五六七八九]/g, (c) => String(digits.indexOf(c)))
    .replace(/0+(?=\d)/g, (m, i, v) => (i && /\d/.test(v[i - 1]) ? m : ""));
}
type DirectoryHistory = {
  related?: Place["related"];
  name: string;
  aliases: readonly string[];
  kind: string;
  label: string;
  hint: string;
  origin: { label: string; url: string };
  additionalOrigin?: { label: string; url: string };
};
const historyCards: readonly DirectoryHistory[] = [
  ...haiyunServiceHistory,
  softwareParkRestaurant,
  tunnelCafeHistory,
  eaCoffeeHistory,
  westParcelStatus,
  yingxueCafeHistory,
  ziqinCafeHistory,
];
const historyEntries = historyCards.map((entry) => ({
  entry,
  queries: new Set([entry.name, ...entry.aliases].map(normalized)),
}));
const parkingQueries = new Set(lingyunParkingApproach.aliases.map(normalized));

export function matchingDirectoryHistory(query: string, category = "") {
  const key = normalized(query);
  return historyEntries.find(
    ({ entry, queries }) => (!category || category === entry.kind) && queries.has(key),
  )?.entry;
}

export function matchingParkingApproach(key: string, query: string) {
  if (key === lingyunParkingApproach.placeKey && parkingQueries.has(normalized(query)))
    return lingyunParkingApproach;
}

// Index route descriptions separately from the alternative names shown on
// place cards. Include sites with custom arrival points (e.g. 颂恩楼) too.
function artStairs(side: "西" | "南", ...extra: string[]) {
  const suffixes = [side + "梯", side + "阶", ...extra];
  for (const at of [side, side + "侧", side + "面"])
    suffixes.push(at + "楼梯", at + "的楼梯", at + "台阶");
  return suffixes.flatMap((s) => ["科艺中心" + s, "科学艺术中心" + s]);
}
function diningStairs(name: string, floors: string[]) {
  return [
    name + "楼梯",
    name + "室内楼梯",
    name + "内部楼梯",
    ...floors.flatMap((floor) => [name + floor, name + floor + "楼梯"]),
  ];
}
const stairQueries: Record<string, string[]> = {
  b382415: artStairs("西", "楼梯", "西门", "西广场大阶", "西广场楼梯"),
  "science-side": [...artStairs("南", "侧梯", "侧楼梯", "二楼侧梯", "二楼入口"), "芙蓉路南梯"],
  b389962: [...diningStairs("芙蓉餐厅", ["一楼", "二楼", "三楼"]), "芙蓉餐厅三楼连廊"],
  b382450: diningStairs("南光餐厅", ["一楼", "二楼"]),
  b382436: ["联兴楼楼梯", "联兴楼外梯"],
  b382413: ["图书馆楼梯"],
  b377588: ["颂恩楼楼梯"],
  [qinyeStairKey]: ["勤业餐厅楼梯"],
  b387933: ["化院大楼梯", "化院长梯", "化学报告厅楼梯", "化学报告厅长梯", "化学大楼梯"],
  b380564: ["明培体育馆楼梯", "明培馆右梯"],
  b380561: ["王清明游泳馆楼梯"],
  b390022: ["海韵实验楼楼梯"],
  b382472: ["自钦楼楼梯"],
};
// An archived café is a search alias for a host, never an independent building pin.
const wiseQueries = new Set([wiseInstitute.name, ...wiseInstitute.aliases].map(normalized));
export function matchingWise(key: string, query: string) {
  if (key === wiseInstitute.parentKey && wiseQueries.has(normalized(query))) return wiseInstitute;
}

export function matchingCafes(key: string, query: string) {
  const q = normalized(query);
  if (!q || !/咖啡|科咖|凤凰花|3味|亚南书院|鹿鸣厅/.test(q)) return [];
  return cafeReferences.filter(
    (c) => c.parentKey === key && [c.name, ...c.aliases].some((a) => normalized(a).includes(q)),
  );
}
// Only match a facility query. Searching the host name still selects
// the ordinary building and its own walking, entry and passport actions.
export function matchingService(key: string, query: string) {
  const q = normalized(query);
  if (!q || (q !== "丰庭园区" && !/便民|服务站|安防|岗亭|物业|值班室|保安/.test(q))) return;
  return communityServiceReferences.find(
    (site) =>
      site.parentKey === key &&
      [site.name, ...site.aliases].some((alias) => normalized(alias).includes(q)),
  );
}
const keys = new Map(
  directoryPlaces.map((p) => [
    p,
    [
      p.name,
      ...(p.displayName ? [p.displayName] : []),
      ...(p.aliases ?? []),
      ...(stairQueries[p.key] ?? []),
      ...[...cafeReferences, ...communityServiceReferences]
        .filter((c) => c.parentKey === p.key)
        .flatMap((c) => [c.name, ...c.aliases]),
    ].map(normalized),
  ]),
);
// In the stair directory, keep both sides of the hall together. Places
// mentioning a stair in their address (including AEDs) still follow.
const stairOrder = new Map(Object.keys(stairQueries).map((key, i) => [key, i]));
export function searchPlaces(query: string, category: string) {
  const q = normalized(query);
  const list = directoryPlaces.filter((p) => !category || p.kind === category);
  if (!q) return list;
  const score = (p: Place) =>
    Math.min(
      ...keys.get(p)!.map((v) => (v === q ? 0 : v.startsWith(q) ? 1 : v.includes(q) ? 2 : 3)),
    );
  const chemistry = chemistryQueries.has(q);
  const parking = parkingQueries.has(q);
  // A nearby building used for directions is not the identity of a
  // numbered shell. Keep full clues and survey IDs independently searchable.
  const named = list.some((p) => normalized(p.name) === q && !isUnverifiedBuildingName(p));
  const meeting = haiyunMeetingKeys(q);
  const matches = list.filter(
    (p) =>
      meeting?.includes(p.key) ||
      (chemistry && chemistryBuildingOrder.has(p.key)) ||
      (parking && p.key === lingyunParkingApproach.placeKey) ||
      (score(p) < 3 &&
        (!named ||
          (!isLocationOnlyNumberedBuilding(p) && !haiyunBlockReference(p.key)) ||
          score(p) === 0)),
  );
  const rank = (p: Place) => {
    if (meeting) {
      const i = meeting.indexOf(p.key);
      if (i >= 0) return i - meeting.length;
    }
    if (q === "楼梯") return stairOrder.get(p.key) ?? stairOrder.size;
    if (chemistry)
      return chemistryBuildingOrder.get(p.key) ?? chemistryBuildingOrder.size + score(p);
    if (parking && p.key === lingyunParkingApproach.placeKey) return -1;
    return score(p);
  };
  return matches.sort(
    (a, b) =>
      rank(a) - rank(b) || Number(normalized(b.name) === q) - Number(normalized(a.name) === q),
  );
}
