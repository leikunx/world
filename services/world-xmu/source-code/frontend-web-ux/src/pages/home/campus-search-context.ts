export { chemistryBuildingOrder } from "./chemistry-directory";

export const chemistryQueries = new Set(["化院", "化学学院", "化学化工学院", "化工"]);

export const eaCoffeeHistory = {
  name: "化学楼旁Ea咖啡",
  aliases: ["Ea咖啡", "化学楼旁"],
  kind: "餐饮",
  label: "历史资料",
  hint: "2013 年厦大校团委文章记载，Ea 咖啡位于化学报告厅正对面，与化学楼接壤。现址、入口及营业状态待核。",
  origin: {
    label: "厦大校团委 · 2013 年",
    url: "https://tw.xmu.edu.cn/info/1061/9265.htm",
  },
};

export const lingyunParkingApproach = {
  placeKey: "b394444",
  aliases: ["凌云十号停车场", "凌云10停车场"],
  label: "车场旁入口",
  hint: "沿停车场旁的步行通道可到凌云10楼前。实际车位与通行情况待核。",
};
