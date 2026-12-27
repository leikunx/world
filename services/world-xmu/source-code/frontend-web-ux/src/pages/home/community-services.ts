import type { WalkTarget } from "./game";
import { fengtingFronts } from "./fengting-front";

const origin = { label: "后勤集团住宿指南", url: "https://hqjt.xmu.edu.cn/info/1023/285522.htm" };
const fengtingHost = "b390917";
const fengtingServiceName = "丰庭片区便民服务站";
const fengtingArrival = fengtingFronts[fengtingHost]!;

export const fengtingServiceExterior = {
  x: fengtingArrival.walk[0]!,
  z: fengtingArrival.walk[1]!,
  entrance: { x: fengtingArrival.look[0]!, z: fengtingArrival.look[1]! },
  pitch: fengtingArrival.pitch,
  key: fengtingHost,
  name: fengtingServiceName,
  reference: {
    label: "丰庭4楼外参考点",
    hint:
      fengtingServiceName +
      " · 校方指南登记于丰庭4的107室。服务站入口待核，可沿游戏内西侧通道离开。",
  },
  directLabel: "在丰庭4楼外步行",
  routeLabel: "导航到丰庭4楼外",
} satisfies WalkTarget & { directLabel: string; routeLabel: string };

type CommunityServiceReference = {
  parentKey: string;
  name: string;
  aliases: string[];
  origin: typeof origin;
  label: string;
  hint: string;
  exterior?: typeof fengtingServiceExterior;
};

// The published addresses are from the 2026 housing guide. P400's walk
// target uses the modeled exterior of its host, reached via the west passage.
const entries = [
  ["b389895", "芙蓉片区", "芙蓉10安防岗亭"],
  ["b389942", "石井片区", "芙蓉11安防岗亭"],
  ["b393344", "凌云上片区", "勤业6物业办公室"],
  ["b393364", "凌云下片区", "凌云2安防岗亭"],
  [fengtingHost, "丰庭片区", "丰庭物业服务处（丰庭4-107室）"],
  ["D01", "新区片区", "新区1安防岗亭"],
  ["haiyun-9", "海韵学生公寓9号楼", "9号楼保安值班室"],
  ["haiyun-15", "海韵学生公寓15号楼", "15号楼保安值班室"],
  ["haiyun-16", "海韵学生公寓16号楼", "16号楼保安值班室"],
] as const;

export const communityServiceReferences: CommunityServiceReference[] = entries.map(
  ([parentKey, area, address]) => ({
    parentKey,
    name: area + "便民服务站",
    aliases: [
      area + "便民站",
      address,
      ...(parentKey === fengtingHost ? ["丰庭4物业服务处107室", "丰庭园区"] : []),
    ],
    origin,
    label: "服务站入口待核",
    hint:
      "2026 年住宿指南登记在" +
      address +
      "。游戏内未还原服务点，现场开放情况待核。" +
      (parentKey === fengtingHost ? "游戏中可绕西侧通道去丰庭4楼外，北院两扇门关闭。" : ""),
    exterior: parentKey === fengtingHost ? fengtingServiceExterior : undefined,
  }),
);
