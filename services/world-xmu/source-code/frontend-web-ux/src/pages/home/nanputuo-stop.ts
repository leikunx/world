import {
  nanputuoFrame,
  nanputuoIndex,
  nanputuoKey,
  stops,
} from "../../../../backend-service/landmarks";

// The old numbered pin is on the lawn. The south bank is the first
// place on that approach where the gate and the pond meet in the view.
export const nanputuoBank = { x: -855.14, z: -639, yaw: 0.03853, pitch: -0.11 };
const { x, z, axis } = nanputuoFrame;
const { name, en } = stops[nanputuoIndex]!;
const entrance: [number, number] = [x + 9.59 * Math.sin(axis), z + 9.59 * Math.cos(axis)];
const walk: [number, number] = [-855.28, -683.12];
export const nanputuoStop = {
  key: nanputuoKey,
  name,
  kind: "校园风光",
  x,
  z,
  walk,
  look: entrance,
  aliases: ["南普陀", en, "南普陀寺山门", "南普陀寺池畔"],
  access: { label: "外观参观", hint: "沿放生池东侧可走到山门前场。" },
  view: "?place=" + name,
};

export function nanputuoWalk(key: string) {
  if (key !== nanputuoKey) return;
  const [x, z] = walk;
  return { x, z, yaw: Math.atan2(entrance[0] - x, z - entrance[1]) };
}
