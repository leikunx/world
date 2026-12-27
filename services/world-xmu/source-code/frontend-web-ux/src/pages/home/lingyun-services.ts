import type { Point, WalkTarget } from "./game";
import { residenceArrival } from "./residence-arrivals";

export type ServiceExterior = WalkTarget & {
  key: string;
  entrance: Point;
  reference: NonNullable<WalkTarget["reference"]>;
  directLabel: string;
  routeLabel: string;
};

const houses = new Map([
  ["b393342", "勤业4"],
  ["b393344", "勤业6"],
  ["b393364", "凌云2"],
]);

export function lingyunServiceExterior(
  host: string,
  name: string,
  hint: string,
  key = host,
): ServiceExterior | undefined {
  const house = houses.get(host);
  if (!house) return;
  const front = residenceArrival(host);
  if (!front) return;
  const [x, z] = front.walk;
  const [u, v] = front.look;
  const label = house + "楼外";
  return {
    x: x!,
    z: z!,
    entrance: { x: u!, z: v! },
    pitch: front.pitch,
    key,
    name,
    reference: { label, hint, hostKey: host, hideStamp: true },
    directLabel: "在" + label + "步行",
    routeLabel: "导航到" + label,
  };
}

export const lingyunDiningReference = {
  key: "p389989",
  hostKey: "b393342",
  displayName: "凌云餐厅区域 · 店面未核",
  access: {
    label: "店面未核",
    hint: "校图图签为估绘。可在勤业4楼外找窄红檐、玻璃双门和短阶。餐厅店面及营业情况待核。",
  },
};

export const lingyunDiningExterior = lingyunServiceExterior(
  lingyunDiningReference.hostKey,
  lingyunDiningReference.displayName,
  lingyunDiningReference.displayName + "。" + lingyunDiningReference.access.hint,
  lingyunDiningReference.key,
)!;
