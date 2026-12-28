import { expect, test } from "bun:test";
import { Box3, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { gymEquipment } from "../src/gym-equipment";
import { stageFrame, stageTrim, threshold } from "../src/gym-plan";
import { Builder, type Library } from "../src/kit";

function equipment(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "clear", "lantern", "shadow", "mark"].map((name, id) => [name, { name, id }]),
  );
  const builder = new Builder({ materials } as unknown as Library, low);
  gymEquipment(builder);
  const [x, z, yaw] = stageFrame;
  const origin = new Vector3(x, threshold, z);
  const vertical = new Vector3(0, 1, 0);
  return [...builder.items.values()].flatMap(({ mat, matrices, colors }) =>
    matrices.map((matrix, i) => {
      const center = new Vector3()
        .setFromMatrixPosition(matrix)
        .sub(origin)
        .applyAxisAngle(vertical, -yaw);
      const size = new Vector3().setFromMatrixScale(matrix);
      return {
        center,
        size,
        bounds: new Box3().setFromCenterAndSize(center, size),
        color: colors[i]!.getHex(),
        finish: mat.name,
      };
    }),
  );
}

test.skipIf(!revisedGround)("035 lamps hang from one rail in front of the gray frame", () => {
  for (const low of [true, false]) {
    const parts = equipment(low);
    const grayHeader = parts.find(({ color, size }) => color === 0xaaa7a1 && size.x > 10)!;
    const curtain = parts.filter(({ color }) => color === 0x941c32);
    const valanceTop = Math.max(...curtain.map(({ bounds }) => bounds.max.y));
    const rig = parts.filter(({ color }) => color === 0x414142);
    const bars = rig.filter(({ center, size }) => center.y < stageTrim.top && size.x > 18);
    const heads = parts.filter(({ color }) => color === 0x2c2a2b);
    const lenses = parts.filter(({ color }) => color === 0x98968c);

    expect(bars).toHaveLength(2);
    expect(bars[0]!.bounds.max.y).toBeLessThan(bars[1]!.bounds.min.y);
    expect(heads.length).toBeGreaterThanOrEqual(6);
    expect(lenses).toHaveLength(heads.length);
    for (const { bounds } of [...bars, ...heads, ...lenses]) {
      expect(bounds.min.y).toBeGreaterThan(valanceTop);
      expect(bounds.min.z).toBeGreaterThan(grayHeader.bounds.max.z);
      expect(bounds.max.y).toBeLessThan(stageTrim.top + 1e-6);
      expect(bounds.max.z).toBeLessThan(stageTrim.front + 1e-6);
    }
    for (const head of heads) {
      const mount = rig.find(
        ({ center, size }) =>
          Math.abs(center.x - head.center.x) < 1e-6 && size.x < 0.1 && center.y < bars[0]!.center.y,
      )!;
      expect(head.bounds.intersectsBox(mount.bounds)).toBeTrue();
      expect(mount.bounds.intersectsBox(bars[0]!.bounds)).toBeTrue();
      expect(lenses.some(({ bounds }) => bounds.intersectsBox(head.bounds))).toBeTrue();
    }
    expect(
      parts.some(({ finish, size }) => finish === "lantern" && Math.abs(size.x - 0.611) < 1e-6),
    ).toBeFalse();
  }
});

test.skipIf(revisedGround)("035 comparison layouts retain their old stage lights", () => {
  for (const low of [true, false]) {
    const parts = equipment(low);
    const oldFront = parts.filter(
      ({ finish, size }) => finish === "lantern" && Math.abs(size.x - 0.611) < 1e-6,
    );
    expect(oldFront).toHaveLength(11);
    expect(parts.some(({ color }) => color === 0x2c2a2b)).toBeFalse();
  }
});
