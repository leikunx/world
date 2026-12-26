import { expect, test } from "bun:test";
import { Box3, Vector3 } from "three";
import { Builder, type Library } from "../src/kit";
import { courtFace, insetRoof } from "../src/school-eaves";
import { teachingGallery } from "../src/school-shell";
import { eastLink, levelY, projects, schools, wall, type School } from "../src/school-plan";

function galleryParts(p: School, low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "stone", "brick", "gallery", "floor", "lantern"].map((name, id) => [
      name,
      { id, name },
    ]),
  );
  const b = new Builder({ materials } as unknown as Library, low);
  teachingGallery(b, p, courtFace(p));
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  return [...b.items.values()].flatMap(({ matrices }) =>
    matrices.map((m) => unit.clone().applyMatrix4(m)),
  );
}

test("the tiled ridge ends behind each gallery and both Lecheng frames admit daylight", () => {
  const wings = schools.filter(courtFace);
  expect(wings.map((p) => p.name).sort()).toEqual(
    ["乐诚堂北翼", "乐诚堂南翼", "成德楼北翼"].sort(),
  );
  for (const p of wings) {
    const side = courtFace(p);
    const roof = insetRoof(p);
    const z = side > 0 ? p.rear : p.face;
    const inner = side > 0 ? p.back + wall : p.front - wall;
    expect((roof.z + (side * roof.depth) / 2 - inner) * side).toBeCloseTo(-0.36);
    const h = levelY(p.n);
    for (const low of [false, true]) {
      const parts = galleryParts(p, low);
      const covered = (x: number, y: number, v: number) =>
        parts.some((box) => box.containsPoint(new Vector3(x, y, v)));
      if (p.name === "成德楼北翼") {
        const a = eastLink.right,
          pitch = (p.left + 8 * p.pitch - a) / 7;
        for (let i = 0; i < 7; i++) {
          expect(covered(a + i * pitch, h - 0.18, z - 0.8)).toBeTrue();
          expect(covered(a + (i + 0.5) * pitch, h - 0.18, z - 0.8)).toBeFalse();
        }
        expect(covered(a + 7.5 * pitch, h - 0.18, z - 0.8)).toBeTrue();
      } else {
        for (let i = 0; i < p.bays; i++) {
          const x = p.left + i * p.pitch,
            mid = x + p.pitch / 2;
          expect(covered(x, h + 0.7, z)).toBeTrue();
          expect(covered(mid, h + 0.7, z)).toBeFalse();
          expect(covered(mid, h + 1.55, z)).toBeTrue();
          if (side > 0) expect(covered(mid, h - 0.12, z + 0.75)).toBe(projects(p, side, i));
        }
      }
      for (const room of p.rooms.filter((r) => r.y >= levelY(1))) {
        const behindWall = (z + inner) / 2;
        const x = (room.left + room.right) / 2;
        expect(covered(x, room.y + 1.8, behindWall)).toBeFalse();
      }
    }
  }
});
