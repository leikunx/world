import type { Block } from "./east-plan";
import { frameAt } from "./lot-kit";
import type { NearbyFacility } from "./nearby-facilities";

export const westParcelStatus = {
  name: "厦大西门快递服务点",
  aliases: ["西门快递", "厦大快递服务点"],
  kind: "邮局物流",
  label: "位置与开放状态待核",
  hint: "2024 年厦大后勤指南记载在群贤路 1 号西门右侧，与厦大信箱分别设有开口。具体入口和当前营业情况待核。",
  origin: {
    label: "厦大后勤集团 · 2024 年收寄指南",
    url: "https://hqjt.xmu.edu.cn/info/1023/190731.htm",
  },
};

// The game's existing flat-roof annex and the outside sign on its west wall.
// This bearing helps orient the walker without identifying a real entrance.
export const westMailboxAnnex: Block = [-1153.02, -358.08, -0.46, 5.6, 6.3];
const [x, z, yaw] = westMailboxAnnex;

export const westMailboxRestroom = {
  key: "p389963",
  aliases: ["西村信箱厕所", "西村信箱卫生间"],
  label: "校图区域 · 入口待核",
  hint: "游戏里的室外参考点朝向模型上的卫生间标志。实际入口与可用情况待核。",
  arrivalLabel: "西村信箱公厕校图区域",
  arrivalHint: "室外定位参考，实际入口与可用情况待核",
  directLabel: "在附近步行",
  routeLabel: "导航到室外参考点",
  directory: {
    look: frameAt(x, z, yaw)(-2.909, 0),
    pitch: -0.085,
    noStamp: true,
    view: undefined,
  },
} satisfies NearbyFacility & {
  key: string;
  directory: { look: number[]; pitch: number; noStamp: boolean; view: undefined };
};
