type FacilityCard = {
  key: string;
  displayName: string;
  aliases: string[];
  access: { label: string; hint: string };
  origin: { label: string; url: string };
  sourceOnly: true;
  noStamp: true;
  related: { key: string; label: string };
};

const diningHallKey = "b389962";

function mapCard(
  key: string,
  displayName: string,
  aliases: string[],
  access: FacilityCard["access"],
  related: FacilityCard["related"],
): FacilityCard {
  return {
    key,
    displayName,
    aliases,
    access,
    origin: {
      label: "厦大校图",
      url: "https://map.xmu.edu.cn/#/poi/detail/poi/" + key.slice(1),
    },
    sourceOnly: true,
    noStamp: true,
    related,
  };
}

// The map pins identify records. The linked building cards have their own approaches.
const cards = new Map<string, FacilityCard>(
  [
    mapCard(
      "p390038",
      "芙蓉餐厅三楼公厕",
      ["芙蓉餐厅公厕", "芙蓉餐厅三楼厕所", "芙蓉餐厅三楼卫生间", "芙蓉餐厅3楼公厕"],
      {
        label: "校图资料 · 三层入口待核",
        hint: "校图标注芙蓉餐厅公厕。三层门位、可走路线和开放状态待核。可另看芙蓉餐厅的楼外入口与公共楼层。",
      },
      { key: diningHallKey, label: "查看芙蓉餐厅" },
    ),
    mapCard(
      "p390933",
      "芙蓉6药店",
      ["芙蓉6药店（药店）"],
      {
        label: "楼外参考 · 药店入口待核",
        hint: "校图将药店标在芙蓉6附近。游戏中可另看芙蓉6楼外连廊，药店门面、入口和营业状态待核。",
      },
      { key: "b389914", label: "查看芙蓉6楼外" },
    ),
    mapCard(
      "p391221",
      "移动营业厅",
      ["中国移动", "中国移动营业厅"],
      {
        label: "附近参照 · 营业厅入口待核",
        hint: "校图收录移动营业厅。可另看芙蓉5楼外作为街段参照。营业厅所在楼栋、运营方、门位和营业状态待核。",
      },
      { key: "b389897", label: "查看芙蓉5楼外参照" },
    ),
  ].map((card) => [card.key, card]),
);

export function furongFacilityCard(key: string) {
  return cards.get(key);
}

export function canonicalFurongPlaceKey(key: string) {
  return key === "p389982" ? diningHallKey : key;
}
