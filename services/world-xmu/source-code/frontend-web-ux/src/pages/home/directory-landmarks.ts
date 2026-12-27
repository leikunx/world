import { stops } from "../../../../backend-service/landmarks";
import { travelTarget } from "./atlas";
import type { Place } from "./campus-index";
import type { Game } from "./game";
import { gatePoint, gates } from "./gates";
import { map } from "./geography";

type NumberedWalk = [way: number, x: number, z: number, hint?: string];

// The unnamed footprints already have passport IDs. Use exterior points
// from the review walks or existing approaches clear of the facades.
const simingWalks: NumberedWalk[] = [
  [156122783, -818.74, -248.18],
  [156122794, -861.96, -277.52],
  [1345636218, -904.5, -362.3],
];
const lingyunWalks: NumberedWalk[] = [
  [164548750, -852, -869, "浅色墙面，窗前有花箱。"],
  [164548747, -827.54, -736.66, "西侧能看到成排窗户和窗下花池。"],
  [1593601205, -797.79, -725.6, "靠草地一侧有窗列和窗下花槽。"],
  [560035878, -662.32, -804.75, "橙红色外墙，背坡一侧靠近围栏。"],
  [560035882, -743.5, -656, "浅色窗墙，北侧墙角有落水管。"],
  [560035883, -758.07, -612.88, "沿围栏南行可看到米色侧窗墙。"],
  [1593601206, -788, -934, "五老峰山道东侧有灰墙，林木会遮挡部分视线。"],
  [164548749, -793.2, -806.57, "折角红砖楼有短台阶和深色玻璃双门。"],
  [560033663, -649, -554, "大南住宅区草地边可看到窗列和大片无窗侧墙。"],
];

function numberedPlaces(walks: NumberedWalk[], district: string): Place[] {
  return walks.flatMap(([id, walkX, walkZ, hint]): Place[] => {
    const outline = map.buildings.find(([way]) => way === id)?.[2];
    if (!outline?.length) return [];
    const number = String(id).slice(-5);
    const x = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
    const z = outline.reduce((sum, [, z]) => sum + z, 0) / outline.length;
    return [
      {
        key: "osm-" + id,
        name: district + "建筑 · " + number,
        kind: "楼宇",
        x,
        z,
        walk: [walkX, walkZ],
        aliases: [number, String(id)],
        access: {
          label: hint ? "待核名称 · 楼外查看" : "待核名称",
          hint: hint ? "游戏内外观。" + hint : "编号对应游戏中的建筑轮廓。可在楼外查看。",
        },
        origin: { label: "OpenStreetMap", url: "https://www.openstreetmap.org/way/" + id },
      },
    ];
  });
}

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
  ...numberedPlaces(simingWalks, "思明"),
  ...numberedPlaces(lingyunWalks, "凌云"),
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
