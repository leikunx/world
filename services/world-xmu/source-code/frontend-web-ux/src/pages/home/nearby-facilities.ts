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
