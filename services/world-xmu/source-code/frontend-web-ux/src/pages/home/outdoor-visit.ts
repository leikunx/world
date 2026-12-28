import { labApproach, labEntrances, labWalk } from "./lab-approach";
import { materialsApproach, materialsWalk } from "./materials-approach";
import { residenceFrontAt, residenceFronts } from "./residence-front";

// The walking map and the district renderer can load in either order.
// Both publish the same immutable addresses for the HUD and the passport.
let district: typeof import("./district-fronts").districtFronts | undefined;
export function useDistrictFronts(fronts: NonNullable<typeof district>) {
  district = fronts;
}
export function districtVisits() {
  return district;
}
function residence(key: string) {
  return residenceFronts[key] ?? district?.homes[key];
}

export function isCourtyardGate(key?: string) {
  return key?.startsWith("courtyard-") ?? false;
}

// Keep the address pin, passport and player-facing approach separate.
// The last few metres of an approach belong to the door the player can see.
const research = new Map<string, string>([
  ["b389839", "材料学院 · 圣诺楼"],
  ["b389842", "凌峰楼"],
  ...labEntrances.map(({ key, name }) => [key, name] as const),
]);

export function exteriorName(key?: string) {
  if (!key) return;
  return research.get(key) ?? residence(key)?.name ?? district?.name(key);
}

export function galleryHomeAt(x: number, z: number) {
  return district?.galleryHome(x, z);
}

export function exteriorAt(x: number, z: number) {
  const address = district?.at(x, z);
  if (address || x > -600) return address;
  if (x < -736 || z < -805 || z > -548) return;
  return materialsApproach(x, z) ?? labApproach(x, z) ?? residenceFrontAt(x, z)?.key;
}

export function exteriorHint(key?: string) {
  const name = exteriorName(key);
  if (!name || !key) return;
  return district?.hint(key) ?? name + (residence(key) ? " · 住宅 · 仅外观" : " · 仅外观");
}

export function exteriorVisit(key: string) {
  const home = residence(key);
  if (home && key === district?.directionOnly)
    return {
      walk: home.walk,
      look: home.look,
      pitch: home.pitch,
      access: {
        label: "方向参考 · 独立入口待核",
        hint: "游戏里丰庭1和6共用楼体。标识指向丰庭6所在一侧，未核实独立入口。",
      },
    };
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
  return labWalk(key) ?? district?.visit(key);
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
