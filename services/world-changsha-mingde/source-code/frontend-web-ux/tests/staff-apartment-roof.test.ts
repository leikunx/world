import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { classroom } from "../src/architecture";
import { revisedGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { wings } from "../src/site";

const materials = new Proxy<Record<string, MeshLambertMaterial>>(
  {},
  {
    get(cache, key) {
      const name = String(key);
      return (cache[name] ??= new MeshLambertMaterial({ name }));
    },
  },
);

for (const low of [true, false]) {
  test(`only the current staff apartment uses the lighter gable tint, low=${low}`, () => {
    for (const [name, tint] of [
      ["教师公寓", revisedGround ? 0x999ca1 : 0x969498],
      ["学生宿舍南楼", 0x969498],
    ] as const) {
      const builder = new Builder({ materials } as unknown as Library, low);
      const index = wings.findIndex(([building]) => building === name);
      classroom(builder, wings[index]!, index);
      const roof = [...builder.items.values()].find(
        ({ shape, mat }) => shape === "gable" && mat.name === "roof",
      );
      expect(roof?.colors.map((color) => color.getHex())).toEqual([tint]);
    }
  });
}
