import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Ray, Vector3 } from "three";
import { birthdayRoom } from "../src/birthday";
import { diningCeiling, diningRooms } from "../src/dining-plan";
import { Builder, type Library } from "../src/kit";

function builder(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "lacquer", "clear", "shadow"].map((name) => [
      name,
      new MeshLambertMaterial({ name }),
    ]),
  );
  return new Builder({ materials } as unknown as Library, low);
}

test("the left birthday illustration has one candle and two hands around the same platter", () => {
  const ovals: { color: string; x: number; y: number; rx: number; ry: number }[] = [];
  const strokes: { width: number; x: number; y: number }[] = [];
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 0,
    arc: noop,
    beginPath: noop,
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    fill: noop,
    fillRect: noop,
    fillText: noop,
    lineTo(x: number, y: number) {
      this.moveTo(x, y);
    },
    moveTo(x: number, y: number) {
      strokes.push({ width: this.lineWidth, x, y });
    },
    restore: noop,
    rotate: noop,
    save: noop,
    stroke: noop,
    strokeRect: noop,
    translate: noop,
    ellipse(x: number, y: number, rx: number, ry: number) {
      ovals.push({ color: this.fillStyle, x, y, rx, ry });
    },
  };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) },
  });
  try {
    for (const low of [true, false]) {
      ovals.length = 0;
      strokes.length = 0;
      birthdayRoom(builder(low));
      const cutout = ovals.filter(({ x, y }) => x < 140 && y > 150 && y < 245);
      const head = cutout.find(({ rx, ry }) => rx >= 15 && ry >= 15)!;
      expect(head).toBeDefined();
      const hands = cutout.filter(({ color, ry }) => color === head.color && ry < 8);
      expect(hands).toHaveLength(2);
      const platter = cutout.find(({ rx, ry }) => rx > 25 && ry < 8)!;
      expect(platter).toBeDefined();
      const [left, right] = hands;
      expect(head.y + head.ry).toBeLessThan(platter.y - platter.ry);
      expect(left!.x).toBeLessThan(platter.x - platter.rx * 0.65);
      expect(right!.x).toBeGreaterThan(platter.x + platter.rx * 0.65);
      for (const hand of hands) {
        expect(Math.abs(hand.y - platter.y)).toBeLessThan(platter.ry);
        expect(
          strokes.some(({ width, x, y }) => width > 4 && x === hand.x && Math.abs(y - hand.y) < 4),
        ).toBeTrue();
      }
      const flames = cutout.filter(({ rx, ry, y }) => rx < 3 && ry > rx && y < platter.y - 25);
      expect(flames).toHaveLength(1);
      expect(flames[0]!.x).toBe(platter.x);
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("window-head returns screen both brick undersides from the recorded table view", () => {
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  const eye = new Vector3(48.36, 1.9, 91.16);
  // M036-01 rays through the old red seam and the red underside beside the transom.
  const ceilingBrick = [
    [54.417, 4.08, 88.551],
    [56.334, 4.08, 88.687],
  ] as const;
  const transomBrick = [
    [52.766, 3.4, 88.345],
    [56.046, 3.4, 88.353],
  ] as const;
  for (const low of [true, false]) {
    const b = builder(low);
    birthdayRoom(b);
    const parts = [...b.items.values()].flatMap(({ mat, matrices, colors }) =>
      matrices.map((matrix, i) => ({
        box: unit.clone().applyMatrix4(matrix),
        color: colors[i]!.getHex(),
        finish: mat.name,
      })),
    );
    const panes = parts.filter(({ finish }) => finish === "clear");
    expect(panes).toHaveLength(2);
    const paneTop = Math.max(...panes.map(({ box }) => box.max.y));
    const ceilingReturns = parts.filter(({ color }) => color === 0xfff9e7);
    const transomReturns = parts.filter(({ color }) => color === 0xeee4cc);
    for (const [returns, targets] of [
      [ceilingReturns, ceilingBrick],
      [transomReturns, transomBrick],
    ] as const) {
      expect(returns).toHaveLength(2);
      for (const { box } of returns) {
        expect(box.min.x).toBeGreaterThan(diningRooms[0].frame[0] + diningRooms[0].opening);
        expect(box.min.y).toBeGreaterThan(paneTop);
        expect(box.max.y).toBeLessThanOrEqual(diningCeiling + 1e-8);
      }
      for (const [x, y, z] of targets) {
        const target = new Vector3(x, y, z);
        const ray = new Ray(eye, target.clone().sub(eye).normalize());
        expect(
          returns.some(({ box }) => {
            const hit = ray.intersectBox(box, new Vector3());
            return hit !== null && eye.distanceTo(hit) < eye.distanceTo(target);
          }),
        ).toBeTrue();
      }
    }
  }
});
