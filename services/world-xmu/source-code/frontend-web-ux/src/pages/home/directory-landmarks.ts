import { stops } from "../../../../backend-service/landmarks";
import { travelTarget } from "./atlas";
import type { Place } from "./campus-index";
import type { Game } from "./game";
import { map } from "./geography";

// These three unnamed footprints already have passport IDs. Use exterior
// viewpoints from the second walk-through and the existing passport approach.
const numberedWalks: [number, number, number][] = [
  [156122783, -818.74, -248.18],
  [156122794, -861.96, -277.52],
  [1345636218, -904.5, -362.3],
];
const numberedPlaces = numberedWalks.flatMap(([id, walkX, walkZ]): Place[] => {
  const outline = map.buildings.find(([way]) => way === id)?.[2];
  if (!outline?.length) return [];
  const number = String(id).slice(-5);
  const x = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
  const z = outline.reduce((sum, [, z]) => sum + z, 0) / outline.length;
  return [
    {
      key: "osm-" + id,
      name: "思明建筑 · " + number,
      kind: "楼宇",
      x,
      z,
      walk: [walkX, walkZ],
      aliases: [number, String(id)],
      access: { label: "待核名称", hint: "编号对应游戏中的建筑轮廓。可在楼外查看。" },
      origin: { label: "OpenStreetMap", url: "https://www.openstreetmap.org/way/" + id },
    },
  ];
});

// Share the map's plaza stop, arrival and legacy passport key for the group.
const groupIndex = 9;
const group = stops[groupIndex]!;
const groupApproach = travelTarget({ driving: false } as Game, group, groupIndex);
export const supplementaryPlaces: Place[] = [
  ...numberedPlaces,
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
