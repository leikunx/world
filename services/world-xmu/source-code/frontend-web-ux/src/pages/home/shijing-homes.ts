import { map, type Outline, type Pair } from "./geography";
import { bayWidth, frontagePlan, publicPorch } from "./porch-plan";
import { along } from "./public-places";

type Plan = {
  name: string;
  lot: number;
  side: number;
  pin: Pair;
  walk: Pair;
  pitch: number;
  directions: string;
};

// Keep the established exterior stops. The side is an index in the game's
// frontage plan. The pitch fits the visible door and canopy from the stop
// after the walking camera accounts for the existing ground slope.
const plans: Record<string, Plan> = {
  b389931: {
    name: "芙蓉8",
    lot: 560033606,
    side: 2,
    pin: [-276, -46.4],
    walk: [-274.72, -57.59],
    pitch: -0.16,
    directions: "沿坡边便道走到浅色墙面的灰檐短阶。",
  },
  b389938: {
    name: "芙蓉9",
    lot: 560033605,
    side: 0,
    pin: [-196.2, -53.7],
    walk: [-198.38, -42.25],
    pitch: 0.02,
    directions: "向下走到低红檐，玻璃门旁有通风格栅。",
  },
  b389942: {
    name: "芙蓉11",
    lot: 156167732,
    side: 0,
    pin: [-244.8, -87.9],
    walk: [-242.64, -77.11],
    pitch: 0.06,
    directions: "认红檐下的深色双扇门，从便道走短阶到门外。",
  },
  b389997: {
    name: "石井1",
    lot: 560033600,
    side: 3,
    pin: [-253.8, -9.6],
    walk: [-255.35, -21.32],
    pitch: -0.15,
    directions: "沿坡向上看灰檐和短阶。",
  },
  b389999: {
    name: "石井2",
    lot: 560033601,
    side: 3,
    pin: [-203.8, -17.2],
    walk: [-207.39, -28.22],
    pitch: -0.15,
    directions: "往红砖墙边的高花池走，从花池旁上短阶。",
  },
  b390001: {
    name: "石井3",
    lot: 560033602,
    side: 2,
    pin: [-154.7, -24.7],
    walk: [-157.08, -35.85],
    pitch: -0.13,
    directions: "从两侧花池之间上短阶，门在红檐下。",
  },
  b390004: {
    name: "石井4-5",
    lot: 560033599,
    side: 2,
    pin: [-214, 15.3],
    walk: [-188.85, -0.18],
    pitch: -0.06,
    directions: "沿两排宿舍之间的便道到组合楼门廊。4号与5号的独立门位待核。",
  },
  b390006: {
    name: "石井6",
    lot: 560033598,
    side: 2,
    pin: [-147.3, 32],
    walk: [-150.75, 21.17],
    pitch: -0.02,
    directions: "从草地围栏一侧看红檐和黑色双扇门。",
  },
  b390008: {
    name: "石井7",
    lot: 560033603,
    side: 0,
    pin: [-139, -62],
    walk: [-150.39, -58.39],
    pitch: -0.16,
    directions: "沿坡边护栏找到灰檐下的短阶。",
  },
};

export type ShijingHome = {
  key: string;
  name: string;
  x: number;
  z: number;
  yaw: number;
  face: ReturnType<typeof frontagePlan>[number];
  door: number;
  outline: Outline;
  walk: Pair;
  look: Pair;
  threshold: Pair;
  pitch: number;
  access: { label: string; hint: string };
};

const homes = new Map<string, ShijingHome>();

export function shijingHome(key: string): ShijingHome | undefined {
  const known = homes.get(key);
  if (known) return known;
  const plan = Object.hasOwn(plans, key) ? plans[key] : undefined;
  if (!plan) return;
  const outline = map.buildings.find(([id]) => id === plan.lot)?.[2];
  if (!outline) return;
  const face = frontagePlan(outline, bayWidth(plan.lot), plan.lot).find(
    ({ index }) => index === plan.side,
  );
  if (!face) return;
  const door = publicPorch(plan.lot, face);
  if (door === undefined) return;
  const [x, z] = plan.pin;
  const threshold = along(face, door, 0.63);
  const home = {
    key,
    name: plan.name,
    x,
    z,
    yaw: face.yaw,
    face,
    door,
    outline,
    walk: plan.walk,
    look: threshold,
    threshold,
    pitch: plan.pitch,
    access: {
      label: "宿舍楼外 · 门不通行",
      hint: `${plan.directions}游戏内宿舍门关闭，实景开放情况待核。`,
    },
  };
  homes.set(key, home);
  return home;
}

const keys = Object.keys(plans);

export function shijingHomeFronts() {
  return keys.map(shijingHome).filter((home): home is ShijingHome => home !== undefined);
}

export function shijingHomeApproach(x: number, z: number): ShijingHome | undefined {
  if (x < -286 || x > -134 || z < -86 || z > 31) return;
  for (const key of keys) {
    const home = shijingHome(key);
    if (!home) continue;
    const dx = x - home.threshold[0];
    const dz = z - home.threshold[1];
    const s = Math.sin(home.yaw);
    const c = Math.cos(home.yaw);
    const outside = dx * s + dz * c;
    if (outside >= 0.02 && outside <= 7.37 && Math.abs(dx * c - dz * s) <= 2.35) return home;
  }
}
