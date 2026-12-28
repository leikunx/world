import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Vector3 } from "three";
import { birthdayRoom } from "../src/birthday";
import { diningInterior } from "../src/dining-interior";
import { diningFloor, diningRooms } from "../src/dining-plan";
import { Builder, type Library } from "../src/kit";

function builder(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "lacquer", "clear", "shadow", "lantern", "stone"].map((name) => [
      name,
      new MeshLambertMaterial({ name }),
    ]),
  );
  return new Builder({ materials } as unknown as Library, low);
}

test("the birthday skirt joins the poster bay and keeps the rest of the side walls intact", () => {
  const room = diningRooms[0];
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  for (const low of [true, false]) {
    const b = builder(low);
    diningInterior(b);
    const parts = [...b.items.values()]
      .filter(({ shape }) => shape === "block")
      .flatMap(({ matrices, colors }) =>
        matrices.map((matrix, i) => ({
          color: colors[i]!.getHex(),
          bounds: unit.clone().applyMatrix4(matrix),
        })),
      );
    const skirts = parts.filter(
      ({ bounds: { min, max } }) =>
        Math.abs(min.y - diningFloor) < 1e-8 && Math.abs(max.y - min.y - 1.03) < 1e-8,
    );
    const east = skirts.filter(({ bounds }) => bounds.min.x > 56);
    east.sort((a, c) => a.bounds.min.z - c.bounds.min.z);
    expect(east.map(({ color }) => color)).toEqual([0x32776e, 0xc6bd9b, 0x32776e]);
    expect(east[0]!.bounds.min.z).toBeCloseTo(room.frame[1] + 0.41);
    expect(east[2]!.bounds.max.z).toBeCloseTo(room.frame[1] + room.depth - 0.41);
    const poster = parts.find(({ color }) => color === 0xefede5)!;
    const skirt = east[1]!.bounds;
    expect(skirt.min.z).toBeCloseTo(poster.bounds.max.z, 6);
    expect(east[0]!.bounds.max.z).toBeCloseTo(skirt.min.z, 6);
    expect(east[2]!.bounds.min.z).toBeCloseTo(skirt.max.z, 6);
    // M036-01 ray through the previous jade sample at (987, 341).
    expect(skirt.containsPoint(new Vector3(56.54, 1.046, 95.11))).toBeTrue();
    expect(skirts.filter(({ bounds }) => bounds.min.x <= 56).map(({ color }) => color)).toEqual([
      0x32776e, 0x8a5535, 0x8a5535,
    ]);
    expect(parts.filter(({ color }) => color === 0x278764 || color === 0x59c09c)).toHaveLength(2);
  }
});

test("the birthday print has a light face within dark hair and three cake tiers held over a red shirt", () => {
  const arcs: { color: string; x: number; y: number; radius: number }[] = [];
  const ovals: { color: string; x: number; y: number; rx: number; ry: number }[] = [];
  const blocks: { color: string; x: number; y: number; width: number; height: number }[] = [];
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const ctx = {
    fillStyle: "",
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    fillRect(x: number, y: number, width: number, height: number) {
      blocks.push({ color: this.fillStyle, x, y, width, height });
    },
    arc(x: number, y: number, radius: number) {
      arcs.push({ color: this.fillStyle, x, y, radius });
    },
    ellipse(x: number, y: number, rx: number, ry: number) {
      ovals.push({ color: this.fillStyle, x, y, rx, ry });
    },
    beginPath: noop,
    fill: noop,
    fillText: noop,
    lineTo: noop,
    moveTo: noop,
    restore: noop,
    rotate: noop,
    save: noop,
    stroke: noop,
    strokeRect: noop,
    translate: noop,
  };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) },
  });
  try {
    for (const low of [true, false]) {
      arcs.length = 0;
      ovals.length = 0;
      blocks.length = 0;
      birthdayRoom(builder(low));
      const face = ovals.find(({ color, ry }) => color === "#ffebbd" && ry > 15)!;
      const hair = arcs.find(({ color, radius }) => color === "#302a35" && radius > 20)!;
      const shirt = blocks.find(({ color }) => color === "#d03d43")!;
      const platter = ovals.find(({ color }) => color === "#513a43")!;
      expect(hair.x - hair.radius).toBeLessThan(face.x - face.rx);
      expect(hair.x + hair.radius).toBeGreaterThan(face.x + face.rx);
      expect(hair.y).toBeLessThan(face.y);
      expect(shirt.x).toBeLessThan(face.x);
      expect(shirt.x + shirt.width).toBeGreaterThan(face.x);
      expect(platter.y).toBeGreaterThan(shirt.y);
      expect(platter.y).toBeLessThan(shirt.y + shirt.height);
      const tiers = blocks.filter(({ color }) => ["#974a38", "#be713e", "#ab5551"].includes(color));
      expect(tiers).toHaveLength(3);
      expect(tiers.map(({ y }) => y)).toEqual([216, 204, 192]);
      expect(tiers.map(({ width }) => width)).toEqual([42, 32, 22]);
      expect(tiers.every(({ x, width }) => x + width / 2 === platter.x)).toBeTrue();
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
