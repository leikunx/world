import type { furongFacilityCard } from "./furong-facilities";

type FacilityCard = NonNullable<ReturnType<typeof furongFacilityCard>>;

const westPortal = { key: "furong-tunnel-west", label: "查看芙蓉隧道西口" };
const eastPortal = { key: "furong-tunnel-east", label: "查看芙蓉隧道东口" };

function mapCard(
  key: string,
  displayName: string,
  aliases: string[],
  access: FacilityCard["access"],
  related: FacilityCard["related"],
): FacilityCard {
  const route = key.startsWith("b") ? "detail/fireBound" : "poi/detail/poi";
  return {
    key,
    displayName,
    aliases,
    access,
    origin: {
      label: "厦大校图",
      url: "https://map.xmu.edu.cn/#/" + route + "/" + key.slice(1),
    },
    sourceOnly: true,
    noStamp: true,
    related,
  };
}

function restroom(key: string, side: "西" | "东", related: FacilityCard["related"]): FacilityCard {
  return mapCard(
    key,
    "芙蓉隧道公厕 · " + side,
    ["芙蓉隧道" + side + "口公厕", "芙蓉隧道" + side + "口厕所", "芙蓉隧道" + side + "口卫生间"],
    {
      label: side + "口附近 · 公厕入口待核",
      hint: `校图在芙蓉隧道${side}口附近标注公厕。公厕门位、可走路线与开放状态待核。`,
    },
    related,
  );
}

// The source markers survive independently of the verified tunnel approaches.
const cards = new Map<string, FacilityCard>(
  [
    mapCard(
      "b390010",
      "后勤综合楼",
      ["芙蓉隧道上盖", "后勤楼"],
      {
        label: "西口上盖 · 楼门待核",
        hint: "后勤综合楼位于芙蓉隧道西口上方。上楼路线与办事入口待核，可另看芙蓉隧道西口。",
      },
      westPortal,
    ),
    restroom("p389976", "西", westPortal),
    restroom("p389978", "东", eastPortal),
  ].map((card) => [card.key, card]),
);

export function tunnelFacilityCard(key: string) {
  return cards.get(key);
}

// The article locates the past cafe only to the tunnel at large.
export const tunnelCafeHistory = {
  name: "芙蓉隧道惜夕湾咖啡屋",
  aliases: ["惜夕湾", "惜夕湾咖啡", "惜夕湾咖啡屋", "芙蓉隧道咖啡屋"],
  kind: "餐饮",
  label: "隧道支线旧址 · 位置待核",
  hint: "2013-11-18 厦大团委报道了这家学生经营的咖啡屋。2024 年建土学院回顾，咖啡屋曾从隧道上方搬入一条支线，后来已成往事。支线入口待核。",
  origin: {
    label: "厦大团委 · 2013-11-18",
    url: "https://tw.xmu.edu.cn/info/1061/9265.htm",
  },
  additionalOrigin: {
    label: "建土学院 · 2024-06-18",
    url: "https://archt.xmu.edu.cn/info/1161/12533.htm",
  },
};
