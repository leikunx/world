import { stops } from "../../../../backend-service/landmarks";
import { travelTarget } from "./atlas";
import type { Place } from "./campus-index";
import type { Game } from "./game";
import { gatePoint, gates } from "./gates";
import { map } from "./geography";

type Exterior = [x: number, z: number, description?: string];

// These OSM ways carry the current passport's unnamed building records.
// A catalog regression checks the IDs against the generated stamp rows.
const numberedWays = new Set([
  // 思明
  152570674, 155906953, 156122783, 156122794, 156166981, 156166983, 156166984, 560033571, 560033586,
  560033604, 560033608, 560033610, 560033611, 560033613, 560033616, 560033624, 560033626, 560033627,
  560033629, 1319648332, 1345636218,
  // 凌云
  164548742, 164548743, 164548744, 164548745, 164548747, 164548749, 164548750, 560033647, 560033649,
  560033663, 560035870, 560035876, 560035878, 560035882, 560035883, 560035889, 1520559235,
  1520559236, 1520559242, 1593601205, 1593601206,
  // 演武
  308159966, 366251843, 366252361, 409154038, 474150156, 486145435, 486145436, 552771905, 564921671,
  564921672, 564921673, 588107416, 588107419, 588107422, 588107424, 588107426, 588107428, 588107434,
  588107436, 1110997838, 1213243560,
  // 海韵
  693346273, 693346274, 693346275, 693346276, 693346277, 693346278, 693346279, 693346280,
  1240889849, 1289670438, 1587334105,
]);
const exterior: Readonly<Partial<Record<number, Exterior>>> = {
  156122783: [-818.74, -248.18],
  156122794: [-861.96, -277.52],
  1345636218: [-904.5, -362.3],
  164548750: [-852, -869, "浅色墙面，窗前有花箱。"],
  164548747: [-827.54, -736.66, "西侧能看到成排窗户和窗下花池。"],
  1593601205: [-797.79, -725.6, "靠草地一侧有窗列和窗下花槽。"],
  560035878: [-662.32, -804.75, "橙红色外墙，背坡一侧靠近围栏。"],
  560035882: [-743.5, -656, "浅色窗墙，北侧墙角有落水管。"],
  560035883: [-758.07, -612.88, "沿围栏南行可看到米色侧窗墙。"],
  1593601206: [-788, -934, "五老峰山道东侧有灰墙，林木会遮挡部分视线。"],
  164548749: [-793.2, -806.57, "折角红砖楼有短台阶和深色玻璃双门。"],
  560033663: [-649, -554, "大南住宅区草地边可看到窗列和大片无窗侧墙。"],
  560033647: [-511.67, -676.87, "从挡墙外的道路能看到低窗和红檐。"],
  560033649: [-575.18, -642.84, "街边能看到浅色门框、台阶和橙色墙面。"],
  560035870: [-487.03, -728.61, "坡地一侧能看到玻璃门和旁边的窗柱。"],
  560035876: [-509, -704.1, "沿坡道绕过挡墙，可从楼外看浅色窗墙和深色双门。"],
  1289670438: [1519.9, 612.2, "从西岸观景点远看对岸建筑。"],
  // Adjust generated passport approaches that meet obstacles or a hillside cut.
  164548745: [-847.1, -709.3],
  308159966: [-1013, -1073.9],
  560033626: [-299.9, -385.5],
  564921671: [-1587.3, -116.1],
  588107424: [-1401.6, -61.2],
  588107436: [-1684.4, -324.6],
  693346274: [1457.8, 472.4],
  693346280: [1519.9, 470.3],
};

// Some approaches have no continuous path from the central campus.
const disconnectedAreas = new Set([
  474150156, 693346273, 693346275, 693346280, 1289670438, 1587334105,
]);
const priorLabels = new Set([156122783, 156122794, 1345636218]);
const tenth = (value: number) => Math.round(value * 10) / 10;
const numberedPlaces: Place[] = map.buildings
  .filter(([way]) => numberedWays.has(way))
  .map(([way, , outline]) => {
    const [a, b] = outline;
    const [u, v] = a!;
    const district = u > 300 ? "海韵" : u < -1000 ? "演武" : v < -475 ? "凌云" : "思明";
    const number = String(way).slice(-5);
    const x = tenth(outline.reduce((sum, [x]) => sum + x, 0) / outline.length);
    const z = tenth(outline.reduce((sum, [, z]) => sum + z, 0) / outline.length);
    const edgeX = (u + b![0]) / 2;
    const edgeZ = (v + b![1]) / 2;
    const setback = 5 / Math.max(1, Math.hypot(edgeX - x, edgeZ - z));
    const [walkX, walkZ, hint] = exterior[way] ?? [
      tenth(edgeX + (edgeX - x) * setback),
      tenth(edgeZ + (edgeZ - z) * setback),
    ];
    const description = hint ? "游戏内外观。" + hint : "编号对应游戏中的建筑轮廓。可在楼外查看。";
    return {
      key: "osm-" + way,
      name: district + "建筑 · " + number,
      kind: "楼宇",
      x,
      z,
      walk: [walkX, walkZ],
      aliases: [number, String(way)],
      access: {
        label: priorLabels.has(way) ? "待核名称" : "待核名称 · 楼外查看",
        hint:
          description + (disconnectedAreas.has(way) ? "部分来路不连通，可选「在此步行」。" : ""),
      },
      origin: { label: "OpenStreetMap", url: "https://www.openstreetmap.org/way/" + way },
    };
  });

// Dataset 349 marks this candidate gate far east of the dataset 340 stairs.
// The original gate node has no name and the historical photo is unregistered.
const hillGate = gates.find((gate) => gate.id === "hill")!;
const hillGateApproach = gatePoint(hillGate, 0, 7);
const hillGatePlace: Place = {
  key: "g-" + hillGate.id,
  noStamp: true,
  name: hillGate.name,
  displayName: "山道闸门 · 五老峰后门待核",
  kind: "山道",
  x: hillGate.x,
  z: hillGate.z,
  walk: [hillGateApproach.x, hillGateApproach.z],
  aliases: ["五老峰后门", "虎山路后门"],
  access: {
    label: "位置待核 · 门外查看",
    hint: "游戏按山道闸门位置展示。它与历史报道中的五老峰后门是否相同、现实是否通行，仍待核实。",
  },
  origin: { label: "OpenStreetMap", url: "https://www.openstreetmap.org/node/1653819636" },
  view: "?gate=" + hillGate.id,
};

// Share the map's plaza stop, arrival and legacy passport key for the group.
const groupIndex = 9;
const group = stops[groupIndex]!;
const groupApproach = travelTarget({ driving: false } as Game, group, groupIndex);
export const supplementaryPlaces: Place[] = [
  ...numberedPlaces,
  hillGatePlace,
  {
    key: "stop-" + groupIndex,
    x: group.x,
    z: group.z,
    name: group.name,
    kind: "校园风光",
    walk: [groupApproach.x, groupApproach.z],
    look: [
      groupApproach.x + Math.sin(groupApproach.yaw),
      groupApproach.z - Math.cos(groupApproach.yaw),
    ],
    pitch: groupApproach.pitch,
    aliases: [group.en],
    view: "?place=" + group.name,
  },
];
