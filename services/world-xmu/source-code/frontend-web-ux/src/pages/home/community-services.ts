import { fengtingFronts } from "./fengting-front";
import { lingyunServiceExterior, type ServiceExterior } from "./lingyun-services";

const origin = { label: "后勤集团住宿指南", url: "https://hqjt.xmu.edu.cn/info/1023/285522.htm" };
const furongHost = "b389895";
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
} satisfies ServiceExterior;

type CommunityServiceReference = {
  parentKey: string;
  name: string;
  aliases: string[];
  origin: typeof origin;
  label: string;
  hint: string;
  exterior?: ServiceExterior;
};

// The 2026 housing guide supplies the addresses. Walk targets use the modeled host exteriors.
const entries = [
  [furongHost, "芙蓉片区", "芙蓉10安防岗亭"],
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
  ([parentKey, area, address]) => {
    const name = area + "便民服务站";
    const hint = "2026 年住宿指南登记在" + address + "。游戏内未还原服务点，现场开放情况待核。";
    const arrivalHint =
      name +
      " · 服务站入口待核。" +
      hint +
      (parentKey === furongHost ? "可用金属色双门和砖花池辨认芙蓉10。" : "");
    const exterior =
      parentKey === fengtingHost
        ? fengtingServiceExterior
        : lingyunServiceExterior(parentKey, name, arrivalHint);
    return {
      parentKey,
      name,
      aliases: [
        area + "便民站",
        address,
        ...(parentKey === fengtingHost ? ["丰庭4物业服务处107室", "丰庭园区"] : []),
      ],
      origin,
      label: "服务站入口待核",
      hint:
        hint +
        (parentKey === fengtingHost
          ? "游戏中可绕西侧通道去丰庭4楼外，北院两扇门关闭。"
          : exterior
            ? "游戏中可到" + exterior.reference.label + "查看周边。"
            : ""),
      exterior,
    };
  },
);
