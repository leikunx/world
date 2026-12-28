import { expect, test } from "bun:test";
import survey from "../../../data/survey/xmu-map/places.json" with { type: "json" };
import records from "../../../data/survey/xmu-map/source-inventory.json" with { type: "json" };
import { canonicalFurongPlaceKey, furongFacilityCard } from "../src/pages/home/furong-facilities";

const byKey = new Map(survey.map((place) => [place.key, place]));

test("Furong facilities with unverified entrances expose only source and building references", () => {
  const related = [
    { key: "b389962", label: "查看芙蓉餐厅" },
    { key: "b389914", label: "查看芙蓉6楼外" },
    { key: "b389897", label: "查看芙蓉5楼外参照" },
  ];
  for (const [i, key] of ["p390038", "p390933", "p391221"].entries()) {
    const card = furongFacilityCard(key)!;
    expect(byKey.has(card.key)).toBe(true);
    expect(card.key).toBe(key);
    expect(card.origin).toEqual({
      label: "厦大校图",
      url: "https://map.xmu.edu.cn/#/poi/detail/poi/" + key.slice(1),
    });
    expect(card.sourceOnly).toBe(true);
    expect(card.noStamp).toBe(true);
    for (const field of ["walk", "look", "x", "z", "view", "entrance", "exterior"])
      expect(card).not.toHaveProperty(field);
    expect(card.related).toEqual(related[i]!);
    expect(byKey.has(card.related.key)).toBe(true);
    expect(furongFacilityCard(card.related.key)).toBeUndefined();
  }
});

test("restroom and storefront labels preserve the evidence level and searchable names", () => {
  const restroom = furongFacilityCard("p390038")!;
  expect(restroom.aliases).toContain(records.records.p390038[0]!);
  expect(restroom.access.label).toBe("校图资料 · 三层入口待核");
  expect(restroom.access.hint).toContain("三层门位、可走路线和开放状态待核");

  const pharmacy = furongFacilityCard("p390933")!;
  expect(pharmacy.displayName).toBe("芙蓉6药店");
  expect(pharmacy.aliases).toContain(records.records.p390933[0]!);
  expect(pharmacy.access.label).toBe("楼外参考 · 药店入口待核");

  const mobile = furongFacilityCard("p391221")!;
  expect(mobile.displayName).toBe(records.records.p391221[0]!);
  expect(mobile.aliases).toContain("中国移动");
  expect(mobile.aliases).toContain("中国移动营业厅");
  expect(mobile.access.label).toBe("附近参照 · 营业厅入口待核");
  expect(mobile.access.hint).toContain("所在楼栋、运营方、门位和营业状态待核");
});

test("the two catalog keys for Furong dining resolve to its building card", () => {
  const primary = byKey.get("b389962")!;
  const duplicate = byKey.get("p389982")!;
  expect(duplicate).toMatchObject({
    name: primary.name,
    view: primary.view,
    x: primary.x,
    z: primary.z,
  });
  for (const place of survey)
    expect(canonicalFurongPlaceKey(place.key)).toBe(
      place.key === duplicate.key ? primary.key : place.key,
    );
});
