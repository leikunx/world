import type { NearbyFacility } from "./nearby-facilities";

// Keep the university map pin for selection. A walk to a host can show
// its facade without identifying a shop door or an indoor amenity.
type HostFacility = NearbyFacility & { hostKey: string };

function shop(hostKey: string, host: string, name: string, aliases: string[]): HostFacility {
  const outside = host.endsWith("楼") ? host + "外" : host + "楼外";
  return {
    hostKey,
    aliases,
    label: "楼外参考 · 入口待核",
    hint:
      "校图标注在" +
      host +
      "。游戏仅可到楼外，店面未还原，入口和营业情况待核。" +
      (host === "克立楼" ? "可进店的超市请查「芙蓉5超市」或「芙蓉6超市」。" : ""),
    arrivalLabel: outside + "参考点",
    arrivalHint: name + (name.endsWith("店") ? "未还原，入口待核" : "店面未还原，入口待核"),
    directLabel: "在" + outside + "步行",
    routeLabel: "导航到" + outside,
  };
}

const references = new Map<string, HostFacility>([
  ["p394528", shop("b382480", "克立楼", "超市", ["克立超市", "克立楼便利店", "克立楼买水"])],
  [
    "p394529",
    shop("b382480", "克立楼", "文创店", [
      "克立楼文创",
      "克立楼文创店",
      "克立楼校园文创产品店",
      "克立楼纪念品",
    ]),
  ],
  [
    "p394533",
    shop("b391215", "敬贤2", "南强书苑", ["敬贤2书店", "敬贤二书店", "敬贤2南强书苑", "南强书店"]),
  ],
  [
    "p389974",
    {
      hostKey: "b382466",
      aliases: ["逸夫楼厕所", "逸夫楼公厕", "逸夫楼卫生间"],
      label: "仅到逸夫楼外",
      hint: "可到逸夫楼外，洗手间室内位置未还原。实际位置与开放情况请看现场指引。",
      arrivalLabel: "逸夫楼外",
      arrivalHint: "洗手间室内位置未还原",
      directLabel: "在逸夫楼外步行",
      routeLabel: "导航到逸夫楼外",
    },
  ],
]);
export function hostFacility(key: string) {
  return references.get(key);
}
