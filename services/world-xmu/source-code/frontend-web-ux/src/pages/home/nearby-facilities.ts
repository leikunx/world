import { chengzhiCafe } from "./nanguang-services";
import { westMailboxRestroom } from "./west-mail-services";
import { yifuCafe } from "./yifu-cafe";

export type NearbyFacility = {
  aliases: string[];
  label: string;
  hint: string;
  arrivalLabel: string;
  arrivalHint: string;
  directLabel: string;
  routeLabel: string;
};

const reference = {
  label: "图签参考",
  directLabel: "在图签附近步行",
  routeLabel: "导航到图签附近",
};

function toiletReference(name: string, alias: string): NearbyFacility {
  return {
    ...reference,
    aliases: [alias],
    hint: "游戏内未还原设施。实际位置与可用情况请核对校图和现场标识。附近楼宇可手动打卡。",
    arrivalLabel: name + "图签附近",
    arrivalHint: "游戏内未还原设施，请核对校图和现场标识",
  };
}

export const qinyeRestroom = {
  key: "p390036",
  aliases: ["勤业餐厅公厕", "勤业餐厅厕所", "勤业餐厅卫生间", "勤业餐厅一楼卫生间"],
  label: "餐厅楼外 · 公厕入口待核",
  hint: "校图收录勤业餐厅一楼公厕。游戏路线止于餐厅楼外，公厕入口和可用情况待核。",
  arrivalLabel: "勤业餐厅楼外参考点",
  arrivalHint: "一楼公厕的入口和可用情况待核",
  directLabel: "在餐厅楼外步行",
  routeLabel: "导航到餐厅楼外",
} satisfies NearbyFacility & { key: string };

// These are existing survey pins. Their game walk points serve as outdoor references.
const facilities = new Map<string, NearbyFacility>([
  [
    "p394531",
    {
      ...reference,
      aliases: ["科学艺术中心文创", "科艺中心文创", "科艺中心文创店", "校园文创产品店（科艺中心）"],
      hint: "科艺中心附近，未还原店面。校图图签仅供定位参考，入口待核。附近楼宇可手动打卡。",
      arrivalLabel: "科艺中心附近 · 文创店图签",
      arrivalHint: "未还原店面",
    },
  ],
  ["p389970", toiletReference("三角公厕", "三角厕所")],
  ["p389980", toiletReference("南强二移动公厕", "南强二移动厕所")],
  ["p389967", toiletReference("群贤二公厕", "群贤二厕所")],
  [westMailboxRestroom.key, westMailboxRestroom],
  [qinyeRestroom.key, qinyeRestroom],
]);

export function nearbyFacility(key: string) {
  return facilities.get(key);
}

// The historical university listing identifies the café, without locating its entrance.
export const scienceCafe = {
  name: "科艺咖啡厅",
  aliases: ["科学艺术中心咖啡厅", "科艺中心咖啡厅", "科咖"],
  parentKey: "b382415",
  label: "入口未核定",
  hint: "游戏内暂未还原，可步行至科学艺术中心楼外。",
  origin: { label: "校方旧站", url: "https://iaec.xmu.edu.cn/info/1691/18981.htm" },
};

export const economicsCafeHost = "b382397";
export const economicsCafeReferenceLabel = "经济楼外参考点";
const economicsCafe = {
  parentKey: economicsCafeHost,
  label: "入口未核定",
  origin: {
    label: "经济研究院旧闻",
    url: "https://wise.xmu.edu.cn/info/1831/153361.htm",
  },
};
const economicsCafeStatus = `游戏内暂未还原，入口及营业状态待核。可步行至${economicsCafeReferenceLabel}。`;

export const sanweiCafeReference = {
  ...economicsCafe,
  name: "经济楼三味咖啡屋",
  aliases: ["三味咖啡屋", "三味咖啡", "三味", "鹿鸣厅"],
  hint: "2014 年校方旧闻记载位于经济楼新楼五楼。" + economicsCafeStatus,
};

export const wangYananCafeReference = {
  ...economicsCafe,
  name: "经济楼王亚南书院咖啡屋",
  aliases: ["王亚南书院咖啡屋", "王亚南书院", "亚南书院"],
  hint: "2014 年校方旧闻记载位于经济楼一楼图书馆外。" + economicsCafeStatus,
};

// Archived listings establish the host buildings and historical floors. The
// directory reuses each host's outdoor walk point for these references.
export const cafeReferences = [
  scienceCafe,
  yifuCafe,
  chengzhiCafe,
  {
    name: "图书馆凤凰花咖啡屋",
    aliases: ["凤凰花咖啡屋", "凤凰花咖啡厅", "图书馆凤凰花咖啡厅"],
    parentKey: "b382413",
    label: "入口未核定",
    hint: "2011 年校方记载位于图书馆二楼休息区外露台。营业状态待核，游戏内暂未还原，可步行至图书馆楼外参考点。",
    origin: { label: "后勤处旧闻", url: "https://zchqc.xmu.edu.cn/info/1362/3241.htm" },
  },
  sanweiCafeReference,
  wangYananCafeReference,
];
