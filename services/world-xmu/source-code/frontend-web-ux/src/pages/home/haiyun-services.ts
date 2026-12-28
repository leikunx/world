import type { Place } from "./campus-index";

const diningGuide = {
  label: "厦大后勤集团 · 2025-08-28 觅食指南",
  url: "https://hqjt.xmu.edu.cn/info/1023/273572.htm",
};

const sixteenExterior = { key: "haiyun-16", label: "看 16 号楼外" };

// The guides name areas or host buildings. These records have no service pin or route.
export const haiyunServiceHistory = [
  {
    name: "海韵学生公寓鸟箱驿站",
    aliases: ["395", "海韵鸟箱", "海韵菜鸟驿站", "海韵学生公寓菜鸟驿站"],
    kind: "邮局物流",
    label: "2024 年资料 · 服务位置待核",
    hint: "2024 年收寄指南登记在海韵一期餐厅后侧（海韵 5 号楼后侧）。具体门面和当前营业情况待核。游戏未还原服务点。",
    origin: {
      label: "厦大后勤集团 · 2024-08-22 收寄指南",
      url: "https://hqjt.xmu.edu.cn/info/1023/190731.htm",
    },
    related: { key: "haiyun-5", label: "看附近的 5 号楼外" },
  },
  {
    name: "海韵一期餐厅公寓门口外卖点",
    aliases: ["406", "海韵一期外卖点", "一期餐厅公寓门口外卖点"],
    kind: "餐饮",
    label: "2025 年资料 · 服务位置待核",
    hint: "2025 年觅食指南记载一期餐厅的外卖点位于学生公寓大门入口。具体摊位和当前营业情况待核。游戏未还原外卖点。",
    origin: diningGuide,
    related: { key: "b392915", label: "看公寓主门" },
  },
  {
    name: "海韵二期餐厅16号楼外卖点",
    aliases: ["407", "海韵二期外卖点", "二期餐厅16号楼外卖点"],
    kind: "餐饮",
    label: "2025 年资料 · 服务位置待核",
    hint: "2025 年觅食指南记载二期餐厅在海韵 16 号宿舍楼下另设外卖点。具体窗口和当前营业情况待核。游戏未还原外卖点。",
    origin: diningGuide,
    related: sixteenExterior,
  },
] as const;

export function haiyunServiceRelated(placeKey: string, serviceSelected = false): Place["related"] {
  if (placeKey === "p395595" || (placeKey === sixteenExterior.key && serviceSelected))
    return sixteenExterior;
}
