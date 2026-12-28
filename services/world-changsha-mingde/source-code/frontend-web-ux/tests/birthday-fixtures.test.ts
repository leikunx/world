import { expect, test } from "bun:test";
import { Box3, MeshLambertMaterial, Vector3 } from "three";
import { birthdayRoom } from "../src/birthday";
import { birthday, diningCeiling, diningFloor, diningRooms } from "../src/dining-plan";
import { offset } from "../src/fixtures";
import { Builder, type Library } from "../src/kit";

const room = diningRooms[0];
const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

function roomParts(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "lacquer", "clear", "shadow"].map((name) => [
      name,
      new MeshLambertMaterial({ name }),
    ]),
  );
  const builder = new Builder({ materials } as unknown as Library, low);
  birthdayRoom(builder);
  return [...builder.items.values()].flatMap(({ shape, mat, matrices, colors }) =>
    matrices.map((matrix, i) => ({
      shape,
      finish: mat.name,
      color: colors[i]!.getHex(),
      bounds: unit.clone().applyMatrix4(matrix),
      center: new Vector3().setFromMatrixPosition(matrix),
    })),
  );
}

test("the window bay has a ceiling-mounted three-blade fan between two suspended strip lights", () => {
  const [tableX, tableZ] = offset(room.frame, -room.columns[3], birthday.v);
  for (const low of [true, false]) {
    const overhead = roomParts(low).filter(
      ({ bounds, center }) => bounds.min.y > diningFloor + 2.6 && Math.abs(center.x - tableX) < 1.2,
    );
    const motor = overhead.find(({ shape, color }) => shape === "column" && color === 0xf6f4ec)!;
    const blades = overhead.filter(
      ({ shape, color }) => shape === "block" && color === motor.color,
    );
    expect(blades).toHaveLength(3);
    expect(Math.abs(motor.center.z - tableZ)).toBeLessThan(0.4);
    for (const blade of blades) {
      expect(blade.bounds.intersectsBox(motor.bounds)).toBeTrue();
      expect(blade.bounds.max.y).toBeLessThan(diningCeiling - 0.3);
    }
    const tubes = overhead.filter(({ color }) => color === 0xfffcf2);
    const windowSide = tubes.filter(({ center }) => center.z < motor.center.z);
    const hallSide = tubes.filter(({ center }) => center.z > motor.center.z);
    expect(windowSide).toHaveLength(2);
    expect(hallSide).toHaveLength(2);
    for (const { bounds, center } of tubes) {
      expect(bounds.max.x - bounds.min.x).toBeGreaterThan(1);
      expect(bounds.max.y - bounds.min.y).toBeLessThan(0.06);
      expect(center.y).toBeLessThan(diningCeiling - 0.35);
      const hangers = overhead.filter(
        (part) => part.color === 0xd7d4c9 && Math.abs(part.center.z - center.z) < 0.1,
      );
      expect(hangers).toHaveLength(2);
      for (const hanger of hangers) expect(hanger.bounds.max.y).toBeCloseTo(diningCeiling, 5);
    }
  }
});

test("the birthday window head is opaque above the existing glazing bays", () => {
  for (const low of [true, false]) {
    const parts = roomParts(low);
    const windows = parts.filter(({ finish }) => finish === "clear");
    const cladding = parts.filter(({ color }) => color === 0xf3e9d8);
    expect(windows).toHaveLength(2);
    expect(cladding).toHaveLength(2);
    for (const { bounds, center } of windows) {
      const head = cladding.find((part) => Math.abs(part.center.x - center.x) < 0.3)!;
      expect(head.bounds.min.y).toBeGreaterThan(bounds.max.y);
      expect(head.bounds.max.y).toBeCloseTo(diningCeiling, 5);
      expect(head.center.z).toBeGreaterThan(center.z);
    }
  }
});
