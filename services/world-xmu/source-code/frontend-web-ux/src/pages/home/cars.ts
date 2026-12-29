import {
  carEditions,
  defaultCarModel,
  type CarModel,
  type SaveData,
} from "../../../../backend-service/save";
import type { Motion } from "@libraries/xmu-multiplayer/protocol";

// Only the paint, name and parking envelope belong in the entry bundle.
// Body stations, wheels, trim and showroom UI load on demand.
function spec(
  label: string,
  color: string,
  length: number,
  width: number,
  height: number,
  next: CarModel,
) {
  return {
    label,
    color,
    length,
    width,
    height,
    next,
    // Catalogue widths exclude mirrors. Include the housings, turned
    // front tyres and bumper trim in both traffic and walking tests.
    bounds: {
      half: length * 0.5 + 0.095,
      width: width * 0.5 + 0.25,
      footHalf: length * 0.5 + 0.4,
      footWidth: width * 0.5 + 0.56,
    },
  };
}

export const cars = {
  gt3: spec("保时捷 911 GT3", "#2483ff", 4.57, 1.85, 1.28, "electric"),
  electric: spec("红色电动跑车", "#ec352a", 4.56, 2.02, 1.22, "gt3"),
  astrag: spec("星汐 GT", "#1564b7", 4.7, 1.91, 1.31, "orielle"),
  orielle: spec("金槐 S", "#e5a536", 4.56, 1.89, 1.28, "lyric"),
  lyric: spec("听澜 12", "#147f76", 4.84, 1.96, 1.34, "kestrel"),
  kestrel: spec("隼影 R", "#adb7be", 4.38, 1.86, 1.24, "coralle"),
  coralle: spec("珊弧 RS", "#be2645", 4.61, 1.97, 1.26, "auric"),
  auric: spec("曙光 9", "#663e94", 4.78, 1.94, 1.3, "gale"),
  gale: spec("烈飓 X", "#ef5621", 4.62, 2, 1.14, "rift"),
  rift: spec("裂空 01", "#48526a", 4.47, 1.96, 1.12, "zenit"),
  zenit: spec("天顶 R", "#bef43b", 4.75, 2.02, 1.18, "tidal"),
  tidal: spec("潮刃 S", "#2fd1c4", 4.36, 1.93, 1.16, "firecrest"),
  firecrest: spec("焰翎 7", "#dc2530", 4.65, 1.99, 1.21, "pulsar"),
  pulsar: spec("脉冲 EV", "#e1ebf7", 4.81, 2.01, 1.15, "alba"),
  alba: spec("白鹭 60", "#fff2d9", 4.16, 1.8, 1.23, "sunbay"),
  sunbay: spec("熙湾 S", "#fabe32", 4.06, 1.78, 1.2, "cove"),
  cove: spec("海岬 T", "#508ccc", 4.32, 1.88, 1.24, "siren"),
  siren: spec("鸣笛 8", "#ed7375", 4.49, 1.96, 1.17, "swift"),
  swift: spec("雨燕 RS", "#207060", 4.2, 1.84, 1.16, "mist"),
  mist: spec("雾帆 2", "#91cddd", 4.51, 1.92, 1.25, "meridian"),
  meridian: spec("子午 L", "#252d42", 4.94, 1.95, 1.46, "nacre"),
  nacre: spec("珠母 6", "#ccdadc", 4.79, 1.91, 1.42, "celadon"),
  celadon: spec("青瓷 9", "#4b8987", 4.88, 1.93, 1.48, "cedar"),
  cedar: spec("雪松 W", "#82403e", 4.71, 1.9, 1.49, "arcadia"),
  arcadia: spec("云庭 V", "#896d50", 4.9, 1.98, 1.53, "solis"),
  solis: spec("曜石 E", "#414362", 4.85, 1.99, 1.39, "astrag"),
} satisfies Record<CarModel, ReturnType<typeof spec>>;

export function peerCar({ electric, edition }: Pick<Motion, "electric" | "edition">): CarModel {
  return electric ? "electric" : (carEditions[(edition ?? 0) - 1] ?? defaultCarModel);
}

const legacyBounds = { half: 2.29, width: 1.06, footHalf: 2.55, footWidth: 1.35 };
export function carBounds(model: CarModel) {
  return model === "gt3" || model === "electric" ? legacyBounds : cars[model].bounds;
}

export type VehicleBox = { dx: number; dz: number; half: number; width: number };

// Project the displacement between centres onto both pairs of axes.
// This works for two vehicles or a parked car next to fixed furniture.
export function boxesOverlap(a: VehicleBox, b: VehicleBox, x: number, z: number, pad: number) {
  const dot = Math.abs(a.dx * b.dx + a.dz * b.dz),
    cross = Math.abs(a.dx * b.dz - a.dz * b.dx);
  return (
    Math.abs(x * a.dx + z * a.dz) < a.half + dot * b.half + cross * b.width + pad &&
    Math.abs(z * a.dx - x * a.dz) < a.width + dot * b.width + cross * b.half + pad &&
    Math.abs(x * b.dx + z * b.dz) < b.half + dot * a.half + cross * a.width + pad &&
    Math.abs(z * b.dx - x * b.dz) < b.width + dot * a.width + cross * a.half + pad
  );
}

export function carGroup(id: CarModel) {
  return id === "gt3" || id === "electric" ? id : "garage-car";
}

// Shared by the small launcher and the live scene. A distant parked car
// can wait until the player gets close, even with prefetch disabled.
export function nearbyCar(
  state?: Pick<SaveData, "car" | "player" | "driving" | "carModel"> | null,
) {
  if (!state) return defaultCarModel;
  const { player, car, driving, carModel } = state;
  if (driving || Math.hypot(car.x - player.x, car.z - player.z) < 160)
    return carModel ?? defaultCarModel;
}
