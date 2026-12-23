import type { Level } from "./levels";
import type { Station } from "./offices";
const tasks = {
  "ms-25": {
    title: "路线数据校对",
    prompt: "选出从尹山湖到园区的湖底路段",
    choices: ["独墅湖南隧道", "宝带桥"],
    answer: 0,
    color: "#50dbc2",
    note: "入口在尹安路匝道。",
  },
  "ms-26": {
    title: "建筑模型验收",
    prompt: "核对二期南立面的红框位置",
    choices: ["左侧", "右侧"],
    answer: 1,
    color: "#ffae80",
    note: "面向二期入口，红框在右侧。",
  },
  zhongmeng: {
    title: "园区导览更新",
    prompt: "为中盟的入口标注街道",
    choices: ["集贤街一侧", "东安路一侧"],
    answer: 0,
    color: "#82c9ff",
    note: "东安路在尹山湖畔。",
  },
};

const themes = {
  "ms-25": ["彩色中庭", "赭黄到蓝色", "蓝灰色幕墙"],
  "ms-26": ["园林主题", "四色元素", "单色石墙"],
  zhongmeng: ["退台花园", "橙色板底", "青瓦屋面"],
} as const;
export const deskNames: Record<Station["id"], string> = {
  A: "导览校对",
  B: "轨道交通",
  C: "空间观察",
  D: "建筑档案",
  E: "数据分析",
};
const line = ["尹山湖", "独墅湖南", "独墅湖邻里中心", "月亮湾", "松涛街"];
export function assignment(level: Level, s: Station) {
  const { office, variant, name, floor } = level;
  const base = tasks[office];
  const [landmark, feature, other] = themes[office];
  const values = Array.from({ length: 5 }, (_, j) => 7 + ((variant * 5 + j * 7) % 17));
  const peak = values.indexOf(Math.max(...values));
  const step = variant % 4;
  const colours = ["#70dbc2", "#9dcbff", "#f4be74", "#e7acfe", "#e7ce74"];
  const i = s.id.charCodeAt(0) - 65;
  const question = (
    title: string,
    prompt: string,
    correct: string,
    wrong: string,
    note: string,
  ) => {
    const answer = (variant + i) % 2;
    return {
      title,
      prompt,
      choices: answer ? [wrong, correct] : [correct, wrong],
      answer,
      note,
      color: colours[i]!,
    };
  };
  const job =
    s.id === "A"
      ? floor === 1
        ? base
        : question(
            "空间导览校对",
            "你正在使用哪一层的共享区？",
            level.label,
            floor === 2 ? "3F" : "2F",
            "看屏幕顶栏的楼层标记。",
          )
      : s.id === "B"
        ? question(
            "地铁站序核对",
            "向桑田岛方向，" + line[step] + "的下一站是？",
            line[step + 1]!,
            line[(step + 3) % 5]!,
            "打开「笔记」查看沿途站序。",
          )
        : s.id === "C"
          ? question(
              "共享空间标牌",
              "这里的公区该用哪块标牌？",
              name,
              office === "ms-25" ? "西庭会客厅" : "新芽共创间",
              "查看「日程」中的集合地点。",
            )
          : s.id === "D"
            ? question(
                "建筑档案编目",
                "哪个设计特征属于这栋楼？",
                feature,
                other,
                "翻到「笔记」，对照建筑特征。",
              )
            : question(
                "到访时段分析",
                "图表中到访最多的是哪个时段？",
                9 + peak + " 时",
                9 + ((peak + 2) % 5) + " 时",
                "打开「客流」，读出最高柱的时刻。",
              );
  return { job, values, landmark, feature, line };
}
