import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { gymEquipment } from "../src/gym-equipment";
import { stageFrame, stands, threshold } from "../src/gym-plan";
import { Builder, type Library } from "../src/kit";
import { allowed } from "../src/navigation";

function equipment(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "clear", "lantern", "shadow", "mark"].map((name, id) => [name, { name, id }]),
  );
  const b = new Builder({ materials } as unknown as Library, low);
  gymEquipment(b);
  return [...b.items.values()].flatMap(({ shape, mat, matrices, colors }) =>
    matrices.map((matrix, i) => ({
      position: new Vector3().setFromMatrixPosition(matrix),
      size: new Vector3().setFromMatrixScale(matrix),
      shape,
      finish: mat.name,
      color: colors[i]!.getHex(),
    })),
  );
}

test.skipIf(!revisedGround)("035 the current stage uses the 13 heads documented in 2025", () => {
  const [stageX, stageZ, yaw] = stageFrame;
  for (const low of [true, false]) {
    const heads = equipment(low)
      .filter(({ color, shape }) => color === 0x2c2a2b && shape === "coping")
      .map(
        ({ position }) =>
          (position.x - stageX) * Math.cos(yaw) - (position.z - stageZ) * Math.sin(yaw),
      )
      .sort((a, b) => a - b);
    expect(heads).toHaveLength(13);
    expect(heads[0]).toBeCloseTo(-6.61);
    expect(heads[6]).toBeCloseTo(0.02);
    expect(heads[12]).toBeCloseTo(7.04);
    expect(heads[7]! - heads[6]!).toBeGreaterThan(heads[8]! - heads[7]!);
  }
});

test.skipIf(!revisedGround)(
  "035 the new handrails stay within the red banks and keep their aisles open",
  () => {
    const banks = stands.filter(({ red }) => red);
    for (const low of [true, false]) {
      const parts = equipment(low);
      const caps = parts.filter(({ color }) => color === 0xb5884a);
      const fascia = parts.filter(({ color }) => color === 0x747477);
      expect(caps).toHaveLength(banks.length);
      expect(fascia).toHaveLength(banks.length);
      for (const { x, z, w, d, firstStep } of banks) {
        const zoneFront = z + d / 2;
        const cap = caps.find(({ position }) => position.x === x)!;
        const face = fascia.find(({ position }) => position.x === x)!;
        expect(cap.shape).toBe("block");
        expect(cap.finish).toBe("plain");
        expect(cap.size.x).toBeCloseTo(w);
        expect(cap.position.z + cap.size.z / 2).toBeLessThan(zoneFront);
        expect(cap.position.y + cap.size.y / 2 - threshold - firstStep).toBeCloseTo(0.875);
        expect(face.position.z + face.size.z / 2).toBeCloseTo(zoneFront);
        expect(face.position.y + face.size.y / 2 - threshold).toBeCloseTo(firstStep);
        const rail = parts.filter(
          ({ position, color }) =>
            color === 0x343337 && position.z === cap.position.z && Math.abs(position.x - x) < w / 2,
        );
        expect(rail).toHaveLength(low ? 9 : 12);
        for (const { position, size, shape, finish } of rail) {
          expect(shape).toBe("block");
          expect(finish).toBe("plain");
          expect(Math.abs(position.x - x) + size.x / 2).toBeLessThanOrEqual(w / 2 + 1e-6);
          expect(position.z + size.z / 2).toBeLessThan(zoneFront);
        }
      }
      for (let i = 1; i < banks.length; i++) {
        const before = banks[i - 1]!;
        const after = banks[i]!;
        const gap = (before.x + before.w / 2 + after.x - after.w / 2) / 2;
        for (const dz of [-0.35, 0, 0.35])
          expect(allowed(gap, before.z + before.d / 2 + dz)).toBeTrue();
      }
    }
  },
);

test.skipIf(revisedGround)("035 the comparison layout does not use the current fittings", () => {
  for (const low of [true, false]) {
    const parts = equipment(low);
    expect(parts.some(({ color }) => color === 0xb5884a || color === 0x747477)).toBeFalse();
    expect(parts.some(({ color }) => color === 0x2c2a2b)).toBeFalse();
  }
});
