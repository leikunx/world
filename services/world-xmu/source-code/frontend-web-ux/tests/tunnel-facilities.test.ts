import { expect, test } from "bun:test";
import survey from "../../../data/survey/xmu-map/places.json" with { type: "json" };
import records from "../../../data/survey/xmu-map/source-inventory.json" with { type: "json" };
import historicSources from "../../../not-code/思明生活服务与园区入口/校方资料.json" with { type: "json" };
import { tunnelCafeHistory, tunnelFacilityCard } from "../src/pages/home/tunnel-facilities";

import { tunnelDirectoryStop } from "../src/pages/home/tunnel-directory";

const byKey = new Map(survey.map((place) => [place.key, place]));
const west = { key: "furong-tunnel-west", label: "查看芙蓉隧道西口" };
const east = { key: "furong-tunnel-east", label: "查看芙蓉隧道东口" };

test("the overbuild and toilet pins are records distinct from the walkable tunnel portals", () => {
  const cards = [
    { key: "b390010", related: west, fragment: "detail/fireBound/390010" },
    { key: "p389976", related: west, fragment: "poi/detail/poi/389976" },
    { key: "p389978", related: east, fragment: "poi/detail/poi/389978" },
  ];
  for (const { key, related, fragment } of cards) {
    const card = tunnelFacilityCard(key)!;
    expect(card.key).toBe(key);
    const marker = byKey.get(key);
    if (!marker) throw Error("Missing marker " + key);
    expect(card.displayName).toBe(marker.name);
    expect(card.origin).toEqual({
      label: "厦大校图",
      url: "https://map.xmu.edu.cn/#/" + fragment,
    });
    expect(card.sourceOnly).toBe(true);
    expect(card.noStamp).toBe(true);
    expect(card.related).toEqual(related);
    const portal = tunnelDirectoryStop(card.related.key);
    expect(portal?.surface).toBe("ground");
    expect(card.related.label).toBe("查看" + portal?.name);
    for (const field of ["walk", "look", "x", "z", "view", "entrance", "exterior"])
      expect(card).not.toHaveProperty(field);
  }
  for (const key of ["s389686", west.key, east.key])
    expect(tunnelFacilityCard(key)).toBeUndefined();
});

test("the west and east restroom cards keep the two official pins and the door evidence gaps", () => {
  expect(records.records.p389976[0]).toBe("芙蓉隧道公厕");
  expect(records.records.p389978[0]).toBe("芙蓉隧道公厕");
  for (const [key, side] of [
    ["p389976", "西"],
    ["p389978", "东"],
  ] as const) {
    const card = tunnelFacilityCard(key)!;
    expect(card.aliases).toContain("芙蓉隧道" + side + "口公厕");
    expect(card.access.label).toBe(side + "口附近 · 公厕入口待核");
    expect(card.access.hint).toContain("门位、可走路线与开放状态待核");
  }
  const building = tunnelFacilityCard("b390010")!;
  expect(building.access.label).toBe("西口上盖 · 楼门待核");
  expect(building.access.hint).toContain("位于芙蓉隧道西口上方");
  expect(building.access.hint).toContain("上楼路线与办事入口待核");
});

test("Xixiwan is a searchable 2013 source with no mapped visit", () => {
  expect(tunnelCafeHistory.name).toBe("芙蓉隧道惜夕湾咖啡屋");
  expect(tunnelCafeHistory.aliases).toContain("惜夕湾");
  expect(tunnelCafeHistory.origin.url).toBe(historicSources.文献.historical.出处);
  expect(tunnelCafeHistory.hint).toContain(historicSources.文献.historical.发布日期);
  expect(tunnelCafeHistory.hint).toContain("支线入口待核");
  expect(tunnelCafeHistory.hint).toContain("已成往事");
  expect(tunnelCafeHistory.additionalOrigin.url).toBe(
    "https://archt.xmu.edu.cn/info/1161/12533.htm",
  );
  for (const field of ["key", "hostKey", "parentKey", "related", "walk", "look", "x", "z", "view"])
    expect(tunnelCafeHistory).not.toHaveProperty(field);
});
