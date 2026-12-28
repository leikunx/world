import { expect, test } from "bun:test";
import { Box3, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { allowed, cameraBlocked } from "../src/navigation";
import { crossingFrame } from "../src/school-eaves";
import { eastLink, levelY, schoolSolids, schools, storey, support } from "../src/school-plan";

const { left, right, north, n } = eastLink;
const centre = (left + right) / 2;
const roofHeight = levelY(n);

function frame(low: boolean) {
  const builder = new Builder({ materials: { stone: { id: 1 } } } as unknown as Library, low);
  crossingFrame(builder);
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  return [...builder.items.values()].flatMap((part) =>
    part.matrices.map((matrix) => unit.clone().applyMatrix4(matrix)),
  );
}

test("four separated top ribs leave daylight through the raised frame", () => {
  for (const low of [true, false]) {
    const parts = frame(low);
    const top = parts.filter(
      ({ min, max }) => min.y > roofHeight + 2.5 && min.x < centre && max.x > centre,
    );
    expect(top).toHaveLength(4);
    for (let i = 0; i <= 3; i++) {
      const rib = new Vector3(centre, roofHeight + 2.65, north + 0.1 - i * 0.75);
      expect(top.filter((part) => part.containsPoint(rib))).toHaveLength(1);
    }
    for (const depth of [0.275, 1.025, 1.775]) {
      const gap = new Vector3(centre, roofHeight + 2.65, north - depth);
      expect(top.some((part) => part.containsPoint(gap))).toBeFalse();
    }
    for (const x of [left, right]) {
      for (const opening of [1.8, 2.39]) {
        const gap = new Vector3(x, roofHeight + opening, north - 1.025);
        expect(parts.some((part) => part.containsPoint(gap))).toBeFalse();
      }
    }
  }
});

test("the ribs fit the existing north roof collision and have no walking surface", () => {
  if (!revisedGround) return;
  const ribs = frame(false).filter(
    ({ min, max }) => min.y > roofHeight + 2.5 && min.x < centre && max.x > centre,
  );
  const northWing = schools.find((wing) => wing.name === "成德楼北翼")!;
  const roof = new Box3();
  schoolSolids(northWing, (x, z, width, depth, high, low = 0) => {
    if (x === northWing.x && high === northWing.top) {
      roof.set(
        new Vector3(x - width / 2, low, z - depth / 2),
        new Vector3(x + width / 2, high, z + depth / 2),
      );
    }
  });
  expect(ribs).toHaveLength(4);
  for (const rib of ribs) {
    expect(roof.containsBox(rib)).toBeTrue();
    const { x, y, z } = rib.getCenter(new Vector3());
    expect(cameraBlocked(x, y, z)).toBeTrue();
    expect(allowed(x, z, y)).toBeFalse();
    expect(allowed(x, z, northWing.top + 0.5)).toBeTrue();
    expect(support(x, z, n * storey)).toBeUndefined();
  }
});
