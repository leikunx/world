import type { Point } from "./game";
import type { Outline } from "./geography";

const reminder = "急救设备位置请查看厦大校图和现场标识。";

function area(center: Point, radius: number, label: string, limitation: string) {
  const outline = Array.from({ length: 16 }, (_, i): Outline[number] => {
    const angle = (i * Math.PI) / 8;
    return [center.x + radius * Math.cos(angle), center.z + radius * Math.sin(angle)];
  });
  return {
    center,
    label,
    outline,
    hint: "阴影为游戏室外示意范围。" + limitation + reminder,
  };
}

// Rounded game coordinates are for map framing only. They do not identify
// an entrance or associate an official AED record with a modeled building.
const areas = new Map([
  [
    "p395598",
    area(
      { x: -1150, z: -150 },
      25,
      "演武体育片区 · 区域参考",
      "题名所指楼梯口未模拟，设备位置未核实。",
    ),
  ],
  [
    "p419424",
    area({ x: -1120, z: -250 }, 25, "明培体育馆东侧一带 · 区域参考", "东侧大门及设备位置未核实。"),
  ],
  [
    "p395591",
    area({ x: -1060, z: -290 }, 20, "群贤片区 · 区域参考", "楼内走廊未模拟，设备位置未核实。"),
  ],
]);

export function aedArea(key: string) {
  return areas.get(key);
}
