import { expect, test } from "bun:test";
import { finishes, riders, wardrobe } from "../wardrobe";

test("a new player gets Changfeng and the original Frostblade finish", () => {
  const actor = wardrobe(null, null);
  expect(riders[actor.suit]).toBe("长风机甲");
  expect(finishes[actor.skin].name).toBe("霜刃");
});
test("the default preserves explicit choices and discards invalid values", () => {
  for (const suit of Object.keys(riders))
    for (const skin of [0, 1, 2]) {
      expect(wardrobe(suit, skin)).toEqual({ suit, skin });
    }
  for (const value of [null, 3, -1, 1.5, "1", {}, ["egret"]]) {
    expect(wardrobe(value, value)).toEqual({ suit: "changfeng", skin: 0 });
  }
});
