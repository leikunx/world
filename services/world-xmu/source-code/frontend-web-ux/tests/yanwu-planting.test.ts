import { expect, test } from "bun:test";
import { Color, Mesh, Raycaster, Scene, Vector3 } from "three";
import { Game } from "../src/pages/home/game";
import { Campus } from "../src/pages/home/campus";
import { onCourt } from "../src/pages/home/athletic-grounds";
import { leaf, fineLeaf } from "../src/pages/home/plants";
import { fieldTours } from "../src/pages/home/field-tours";
import { playFields } from "../src/pages/home/running-tracks";
import { footing } from "../src/pages/home/acoustics";
import { terrainHeight } from "../src/pages/home/relief";
import { yanwu } from "../src/pages/home/track-plan";
import { besideYanwu, yanwuPalms } from "../src/pages/home/yanwu-planting";

for (const high of [false, true]) {
  test("Yanwu west palm row keeps the two paths and the rubber lanes open, high=" + high, () => {
    const c = new Campus(new Scene(), new Game(), high);
    c.place(32, 28, 0.7);
    c.base = 19;
    c.clearPlanting = onCourt;
    const seed = c.seed;
    yanwuPalms(c);
    expect([c.ox, c.oz, c.axis, c.base, c.seed]).toEqual([32, 28, 0.7, 19, seed]);
    const fronds = c.bins.get(high ? fineLeaf : leaf)!;
    const locations = new Map<string, number>();
    for (const { matrix } of fronds) {
      const e = matrix.elements;
      const [x, y, z] = [e[12]!, e[13]!, e[14]!];
      expect(besideYanwu(x, z)).toBe(true);
      expect(onCourt(x, z)).toBe(false);
      expect(c.game.solid(x, z, 0.13)).toBe(true);
      expect(y - terrainHeight(x, z)).toBeGreaterThan(4.9);
      expect(y - terrainHeight(x, z)).toBeLessThan(7.3);
      const key = x.toFixed(3) + "," + z.toFixed(3);
      locations.set(key, (locations.get(key) ?? 0) + 1);
    }
    expect(locations.size).toBeGreaterThanOrEqual(16);
    for (const count of locations.values()) expect(count).toBe(12);
    for (const u of [-49, -48, -47, -6, -4, -2, 0]) {
      for (let v = -60; v <= -41; v += 0.25) {
        const p = yanwu.point(u, v);
        expect(c.game.solid(p.x, p.z, 0.55)).toBe(false);
      }
    }
    for (let u = -62; u <= 65; u++) {
      const p = yanwu.point(u, -42);
      expect(c.game.solid(p.x, p.z, 0.7)).toBe(false);
    }
  });
}
test("both end aprons belong to the turquoise rubber, clear of the pitch and blue lanes", () => {
  const c = new Campus(new Scene(), new Game());
  playFields(c);
  c.scene.updateMatrixWorld();
  const deck = c.scene.children.find((m) => m.userData.ground && m.position.x === yanwu.x) as Mesh;
  function sample(u: number, v: number, kind: string) {
    const p = yanwu.point(u, v);
    c.game.player.x = p.x;
    c.game.player.z = p.z;
    expect(footing(c.game)).toBe(kind);
    const hit = new Raycaster(new Vector3(p.x, 12, p.z), new Vector3(0, -1, 0)).intersectObject(
      deck,
    )[0]!;
    expect(hit.point.y - terrainHeight(p.x, p.z)).toBeLessThan(0.08);
    return new Color()
      .fromBufferAttribute(deck.geometry.getAttribute("color"), hit.face!.a)
      .getHexString();
  }
  for (const side of [-1, 1]) {
    for (const v of [-12, 0, 12]) {
      for (const u of [55, 63, 72]) expect(sample(side * u, v, "track")).toBe("218880");
      expect(sample(side * 50, v, "grass")).not.toBe("218880");
    }
    expect(sample(side * 80.2, 0, "track")).toBe("17619b");
    expect(sample(side * 51.4, -33.84, "track")).toBe("218880");
    expect(sample(side * 51.4, -33.42, "grass")).toBe("457f41");
    expect(sample(side * 30, -34.3, "grass")).toBe("497f46");
  }
  const tour = fieldTours.find((t) => t.id === "yanwu-track")!;
  for (const angle of [6, 7]) {
    const [x, , z] = tour.views[angle]!;
    expect(yanwu.ground(x, z)).toBe("track");
    expect(c.game.solid(x, z, 0.5)).toBe(false);
  }
});
