import { expect, test } from "bun:test";
import * as T from "three";
import { Work, hangSigns } from "../src/workshop";

test("bare museum lettering stays transparent and distinct from a backed plaque", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  const letters: [string, string, number, number][] = [];
  let fills = 0;
  const ctx = {
    font: "",
    fillText(s: string, x: number, y: number) {
      letters.push([s, this.font, x, y]);
    },
    fillRect() {
      fills++;
    },
    strokeRect() {},
  };
  const doc = { createElement: () => ({ getContext: () => ctx }) };
  const material = new T.MeshLambertMaterial();
  try {
    Object.defineProperty(globalThis, "document", { value: doc, configurable: true });
    const w = new Work();
    const empty = w.build("empty", material);
    hangSigns(empty);
    expect(empty.userData.lettered).toBeUndefined();
    const p: [number, number, number] = [2, 3, 4];
    w.plaque("AB", p, 0, 2, 1, false);
    w.signs.push({ label: "AB", p, angle: 2, width: 2, height: 1, dark: false, lettersOnly: true });
    const g = w.build("hall", material);
    hangSigns(g);
    hangSigns(g);
    expect(g.children).toHaveLength(3);
    const [, board, lettering] = g.children;
    if (!(board instanceof T.Mesh && lettering instanceof T.Mesh))
      throw new Error("Missing lettering");
    expect(board.material.transparent).toBe(false);
    expect(board.material.depthWrite).toBe(true);
    expect(lettering.material.transparent).toBe(true);
    expect(lettering.material.depthWrite).toBe(false);
    expect(lettering.material.map.colorSpace).toBe(T.SRGBColorSpace);
    expect(lettering.material.map.anisotropy).toBe(4);
    expect(lettering.position.toArray()).toEqual(p);
    expect(lettering.rotation.y).toBe(-2);
    expect(fills).toBe(1);
    expect(letters.map(([s]) => s)).toEqual(["A", "B", "A", "B"]);
    expect(letters[0]?.[1]).toContain("Kaiti");
    expect(letters[2]?.[1]).toContain("Helvetica");
    expect(letters[2]?.[2]).toBeCloseTo(640 * (0.057 + 0.886 / 4));
    expect(letters[3]?.[3]).toBeCloseTo(320 * 0.52);
    for (const child of g.children) if (child instanceof T.Mesh) child.geometry.dispose();
  } finally {
    material.dispose();
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
