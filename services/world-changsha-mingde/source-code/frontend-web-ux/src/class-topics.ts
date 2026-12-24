import type { Room } from "./desk-plan";

// Keep this order stable. The room variant fixes the lesson on saved visits.
// A directory visit needs only the labels, without the board drawings.
export const topics = {
  parabola: { subject: "数学", title: "二次函数的图象" },
  autumn: { subject: "语文", title: "《登高》的远近与动静" },
  relativeClause: { subject: "英语", title: "定语从句中的关系词" },
  motion: { subject: "物理", title: "速度图象与位移" },
  water: { subject: "化学", title: "水分子的空间构型" },
  plant: { subject: "生物学", title: "植物细胞的结构" },
  timeline: { subject: "历史", title: "从岳麓书院到湖南大学" },
  contours: { subject: "地理", title: "等高线与坡度" },
  discussion: { subject: "思想政治", title: "公共事务中的协商" },
  series: { subject: "信息技术", title: "折半查找" },
  wave: { subject: "数学", title: "正弦函数的周期" },
  forces: { subject: "物理", title: "水平桌面上的书" },
  reflection: { subject: "语文", title: "《赤壁赋》中的水与月" },
  perfectTense: { subject: "英语", title: "过去与现在的联系" },
  amount: { subject: "化学", title: "物质的量与质量" },
  foodChain: { subject: "生物学", title: "草地上的食物链" },
  transit: { subject: "历史", title: "长沙的近代交通" },
  river: { subject: "地理", title: "湘江与洞庭湖" },
  prices: { subject: "思想政治", title: "市场价格与供求" },
  binary: { subject: "信息技术", title: "二进制的位权" },
};
export type Topic = keyof typeof topics;
const keys = Object.keys(topics) as Topic[];
export const topicFor = (room: Room) => keys[room.variant % keys.length]!;
