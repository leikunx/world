import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { Builder, type Library } from "../src/kit";
import { flatCarving } from "../src/shuren-exhibition";
import { tablets } from "../src/sizhen";

test("body excerpts extend down the board and wear stays faint in both detail levels", () => {
  const columns = new Map<number, number[]>();
  const wear: number[] = [];
  const context = {
    fillStyle: "",
    globalAlpha: 1,
    fillText(_text: string, x: number, y: number) {
      if (this.fillStyle === "#352923") return;
      const rows = columns.get(x) ?? [];
      rows.push(y / canvas.height);
      columns.set(x, rows);
    },
    fillRect() {
      if (this.fillStyle === "#83a68d68") {
        wear.push(this.globalAlpha * (0x68 / 0xff));
      }
    },
  };
  const canvas = { width: 0, height: 0, getContext: () => context };
  const saved = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  const library = { materials: { plain: new MeshLambertMaterial() } } as unknown as Library;
  try {
    for (const low of [false, true]) {
      columns.clear();
      wear.length = 0;
      flatCarving(new Builder(library, low), tablets[1]);

      const bodyCount = tablets[1].lines.length - 3;
      const body = [...columns.values()].slice(0, bodyCount);
      expect(body).toHaveLength(bodyCount);
      for (const rows of body) {
        const bottom = rows.at(-1)!;
        expect(bottom).toBeGreaterThan(rows.length === 7 ? 0.72 : 0.58);
        expect(bottom).toBeLessThan(0.76);
      }
      expect(wear.length).toBeGreaterThan(0);
      expect(Math.max(...wear)).toBeLessThan(0.19);
    }
  } finally {
    if (saved) Object.defineProperty(globalThis, "document", saved);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
