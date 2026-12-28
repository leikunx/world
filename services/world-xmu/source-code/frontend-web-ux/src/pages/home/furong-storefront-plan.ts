import { furongHall } from "./furong-court";

const sin = Math.sin(furongHall.yaw);
const cos = Math.cos(furongHall.yaw);

function point(u: number, v: number): [number, number] {
  return [furongHall.x + u * cos + v * sin, furongHall.z - u * sin + v * cos];
}

// The 2025 photo establishes the two sides of the corner. The door centers
// and standing points are fitted to the game model and the public paving.
export const furongStorefronts = [
  {
    key: "p391212",
    number: "357",
    name: "电信营业厅",
    aliases: ["357", "中国电信", "芙蓉餐厅电信"],
    label: "历史门面 · 仅外观",
    description: "面向芙蓉餐厅中庭的蓝棚门面，参考 2025 年校方照片。当前营业情况待核。",
    walk: point(12.2, 39.4),
    look: point(12.2, 35.14),
    yaw: furongHall.yaw,
    pitch: -0.15,
  },
  {
    key: "场所-405",
    number: "405",
    name: "芙蓉餐厅转角茶饮店",
    aliases: ["405", "转角茶饮店", "芙蓉餐厅茶饮"],
    label: "历史门面 · 仅外观",
    description:
      "参考 2025 年校方照片。绕芙蓉餐厅转角，沿外墙看红底招牌、橙棚和长凳。店名和当前营业情况待核。",
    walk: point(23.6, 29.8),
    look: point(20.32, 29.8),
    yaw: furongHall.yaw + Math.PI / 2,
    pitch: -0.17,
  },
] as const;

export function furongStorefront(key: string) {
  return furongStorefronts.find((front) => front.key === key);
}
