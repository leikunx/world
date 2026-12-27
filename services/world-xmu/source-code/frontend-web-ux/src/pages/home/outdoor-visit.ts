import { labApproach, labEntrances, labWalk } from "./lab-approach";
import { materialsApproach, materialsWalk } from "./materials-approach";
import { residenceFrontAt, residenceFronts } from "./residence-front";

// Keep the address pin, passport and player-facing approach separate.
// The last few metres of an approach belong to the door the player can see.
const research = new Map<string, string>([
  ["b389839", "材料学院 · 圣诺楼"],
  ["b389842", "凌峰楼"],
  ...labEntrances.map(({ key, name }) => [key, name] as const),
]);

export function exteriorName(key?: string) {
  if (!key) return;
  return research.get(key) ?? residenceFronts[key]?.name;
}

export function exteriorAt(x: number, z: number) {
  if (x < -736 || x > -600 || z < -805 || z > -548) return;
  return materialsApproach(x, z) ?? labApproach(x, z) ?? residenceFrontAt(x, z)?.key;
}

export function exteriorHint(key?: string) {
  const name = exteriorName(key);
  if (!name || !key) return;
  return name + (residenceFronts[key] ? " · 住宅 · 仅外观" : " · 仅外观");
}

export function exteriorVisit(key: string) {
  const home = residenceFronts[key];
  if (home)
    return {
      walk: home.walk,
      look: home.look,
      pitch: home.pitch,
      access: {
        label: "住宅 · 仅外观",
        hint: "门前可查看楼号，游戏内未开放住宅。",
      },
    };
  const site = materialsWalk(key);
  if (site)
    return {
      walk: [site.x, site.z],
      look: [site.entrance.x, site.entrance.z],
      pitch: site.pitch,
      access: { label: "仅外观", hint: exteriorName(key) + "，游戏内未开放室内。" },
    };
  return labWalk(key);
}

export function exteriorStart(key: string) {
  const stop = exteriorVisit(key);
  if (!stop) return;
  const [x, z] = stop.walk;
  return {
    x: x!,
    z: z!,
    yaw: Math.atan2(stop.look[0]! - x!, z! - stop.look[1]!),
    pitch: stop.pitch,
  };
}
