import { staticRays } from "./camera-occlusion";
import { expect, test } from "bun:test";
import { Color, Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3 } from "three";
import { apartmentCourts } from "../src/pages/home/apartment-courts";
import { Campus } from "../src/pages/home/campus";
import { eastGardens } from "../src/pages/home/east-gardens";
import {
  apartmentNumbers,
  apartmentWing,
  apartmentWings,
  galleries,
  type Block,
} from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { haiyunWingDetails } from "../src/pages/home/haiyun-wing-details";
import { terrainHeight } from "../src/pages/home/relief";

function fixture(high: boolean) {
  const c = new Campus(new Scene(), new Game(), high);
  apartmentCourts(c, terrainHeight);
  const obstacles = c.game.obstacles.length;
  haiyunWingDetails(c);
  expect(c.game.obstacles).toHaveLength(obstacles);
  const meshes = Array.from(c.bins).flatMap(([geometry, rows]) =>
    rows.map(({ matrix, color }) => {
      const mesh = new Mesh(geometry, new MeshBasicMaterial({ color }));
      mesh.matrixWorld.copy(matrix);
      return mesh;
    }),
  );
  function ray(from: Vector3, direction: Vector3) {
    const hit = new Raycaster(from, direction.normalize(), 0, 10).intersectObjects(meshes)[0];
    if (!hit) return;
    return {
      color: ((hit.object as Mesh).material as MeshBasicMaterial).color.getHexString(),
      y: hit.point.y,
    };
  }
  function viewFromCourt([x, z, yaw, , depth]: Block, u: number, y: number, v = depth / 2) {
    c.place(x, z, yaw);
    const from = c.project(u, depth / 2 + 3.6);
    const target = c.project(u, v);
    const floor = terrainHeight(x, z);
    const eye = terrainHeight(from.x, from.z) + 1.65;
    return ray(
      new Vector3(from.x, eye, from.z),
      new Vector3(target.x - from.x, floor + y - eye, target.z - from.z),
    )?.color;
  }
  return { c, ray, viewFromCourt };
}

for (const high of [false, true]) {
  const tier = high ? "high" : "low";
  test(`${tier} graphics show distinct courtyard finishes and retain the residential doors`, () => {
    const { c, ray, viewFromCourt } = fixture(high);
    const wing = (index: number) => apartmentWings[index]!;
    expect(viewFromCourt(wing(25), 2.064, 1.56, 6.86)).toBe("84977d");
    expect(viewFromCourt(wing(26), -2.064, 1.56, 6.86)).toBe("616a69");
    expect(viewFromCourt(wing(25), -5.028, 0.55)).toBe("84977d");
    expect(viewFromCourt(wing(25), -5.028, 3.77)).toBe("a1ad90");
    expect(viewFromCourt(wing(26), 5.028, 0.55)).toBe("616a69");
    expect(viewFromCourt(wing(10), 1.57, 1.53, wing(10)[4] / 2 - 0.17)).toBe("62696a");
    expect(viewFromCourt(wing(11), -1.57, 1.53, wing(11)[4] / 2 - 0.17)).toBe("c1c7bd");
    expect(viewFromCourt(wing(10), -3.703, 0.42, wing(10)[4] / 2 - 1.8)).toBe("656c70");
    expect(viewFromCourt(wing(11), 3.568, 1.23, wing(11)[4] / 2 - 1.8)).toBe("b5bab4");
    expect(viewFromCourt(wing(11), 3.568, 2.35, wing(11)[4] / 2 - 1.83)).toBe("404647");
    for (const index of [12, 13]) {
      const [x, z, yaw, , depth] = wing(index);
      expect(viewFromCourt(wing(index), index === 12 ? -3.635 : 3.635, 2.19, depth / 2 - 1.8)).toBe(
        "b5bab4",
      );
      c.place(x, z, yaw);
      for (const offset of [-0.74, -0.55, 0.44, 0.67]) {
        const point = c.project(1.74, depth / 2 - offset);
        const finish = ray(
          new Vector3(point.x, terrainHeight(x, z) + 1.65, point.z),
          new Vector3(0, 1, 0),
        );
        expect(finish?.color).toBe(index === 12 ? "eceee9" : "8b8c80");
      }
    }
    for (const index of [10, 11, 12, 13, 25, 26]) {
      const [x, z, yaw, , depth] = wing(index);
      const short = index >= 25;
      expect(viewFromCourt(wing(index), 0.62, 1.6, depth / 2 + (short ? 0.92 : -0.28))).toBe(
        short ? "2f454c" : "2f4852",
      );
      c.place(x, z, yaw);
      const point = c.project(0, depth / 2 - 0.3);
      expect(c.game.solid(point.x, point.z, 0.32)).toBe(true);
    }
  });

  test(`${tier} graphics fit the gallery fixtures below the existing slabs and above the walkways`, () => {
    const { c, ray } = fixture(high);
    const crossings = galleries.filter(({ number }) => number === 16 || number === 17);
    expect(crossings).toHaveLength(4);
    for (const {
      number,
      sign,
      lot: [x, z, yaw, width],
      origin,
    } of crossings) {
      c.place(x, z, yaw);
      for (let u = -width / 2 - 1; u <= width / 2 + 1; u += 0.2) {
        const point = c.project(u, 0);
        expect(c.game.solid(point.x, point.z, 0.45)).toBe(false);
      }
      const offset = number === 16 ? 0.55 : -0.45;
      const points =
        sign < 0
          ? ([
              [0, offset, "8b8c80"],
              [0, -offset, "e7e5d6"],
            ] as const)
          : ([
              [-0.26 * width, offset, "e7e5d6"],
              [0.26 * width, offset, "e7e5d6"],
            ] as const);
      for (const [u, v, color] of points) {
        const point = c.project(u, v);
        const ground = terrainHeight(point.x, point.z);
        const hit = ray(new Vector3(point.x, ground + 1.65, point.z), new Vector3(0, 1, 0));
        expect(hit?.color).toBe(color);
        expect(hit!.y - ground).toBeGreaterThan(2.55);
        expect(hit!.y - terrainHeight(origin[0], origin[1])).toBeLessThan(3.18);
      }
    }
    const {
      lot: [x, z, yaw],
      origin,
    } = galleries.find(({ number }) => number === 7)!;
    c.place(x, z, yaw);
    for (const v of [-0.51, 0.51]) {
      const point = c.project(0, v);
      const grade = terrainHeight(point.x, point.z);
      const hit = ray(new Vector3(point.x, grade + 1.65, point.z), new Vector3(0, 1, 0));
      expect(hit?.color).toBe("8b8c80");
      expect(hit!.y - grade).toBeGreaterThan(2.55);
      expect(hit!.y - terrainHeight(origin[0], origin[1])).toBeLessThan(3.18);
    }
  });
}

test("wing details preserve placement and stay out of archive recording", () => {
  const c = new Campus(new Scene(), new Game());
  c.place(4, 7, 1.35);
  c.base = 8;
  c.lot = "adjacent";
  c.rooftop = true;
  haiyunWingDetails(c);
  expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop]).toEqual([4, 7, 1.35, 8, "adjacent", true]);
  expect([...c.bins.values()].flat().every((part) => part.rooftop === false)).toBe(true);
  c.bins.clear();
  c.scene.clear();
  c.scene.userData.recordLot = () => {
    throw new Error("unexpected archive detail");
  };
  haiyunWingDetails(c);
  expect(c.bins.size).toBe(0);
  expect(c.scene.children).toHaveLength(0);
});

const approachSamples = [
  [
    7,
    [
      [-2.45, 3.39, "#a46e58"],
      [2.45, 3.39, "#a46e58"],
    ],
  ],
  [
    8,
    [
      [0.62, 5.12, "#bfbab0"],
      [0.62, 4.79, "#8c8881"],
      [1.78, 5.21, "#8c8881"],
    ],
  ],
  [9, [[-2.75, 4.33, "#bfbab0"]]],
  [
    10,
    [
      [0, 4.86, "#a46e58"],
      [0, 5.44, "#a46e58"],
    ],
  ],
] as const;

for (const high of [false, true]) {
  test(`${high ? "high" : "low"} graphics distinguish the original courtyards while keeping approach and crossing clearance`, () => {
    const c = new Campus(new Scene(), new Game(), high);
    apartmentCourts(c, terrainHeight);
    eastGardens(c);
    const before = c.scene.children.filter(
      (child): child is Mesh => child instanceof Mesh && child.userData.ground === true,
    );
    const obstacles = c.game.obstacles.slice();
    haiyunWingDetails(c);
    c.scene.updateMatrixWorld(true);
    expect(c.game.obstacles).toEqual(obstacles);
    const surfaces = c.scene.children.filter(
      (child): child is Mesh => child instanceof Mesh && child.userData.ground === true,
    );
    const additions = surfaces.filter((child) => !before.includes(child));
    expect(additions).toHaveLength(1);
    const visibleHits = staticRays(surfaces, true);
    const originalHits = staticRays(before, true);
    function floorAt(u: number, v: number) {
      const { x, z } = c.project(u, v);
      const grade = terrainHeight(x, z);
      const search = new Raycaster(new Vector3(x, grade + 1.65, z), new Vector3(0, -1, 0), 0, 2);
      return { grade, search };
    }
    function expectPaving(u: number, v: number, hex: string, elevation = 0.083) {
      const { search, grade } = floorAt(u, v);
      const [hit] = visibleHits(search);
      expect(hit?.object, `${c.ox} ${c.oz} ${u} ${v}`).toBe(additions[0]!);
      expect(Math.abs(hit!.point.y - grade - elevation)).toBeLessThan(0.004);
      const oldHit = originalHits(search)[0];
      expect(hit!.point.y - oldHit!.point.y).toBeLessThan(0.05);
      const color = new Color().fromBufferAttribute(
        additions[0]!.geometry.attributes.color!,
        hit!.face!.a,
      );
      const expected = new Color(hex);
      expect(color.r).toBeCloseTo(expected.r, 2);
      expect(color.g).toBeCloseTo(expected.g, 2);
      expect(color.b).toBeCloseTo(expected.b, 2);
    }
    for (const [number, samples] of approachSamples) {
      const indices = apartmentNumbers.flatMap((n, i) => (n === number ? [i] : []));
      expect(indices).toHaveLength(2);
      for (const index of indices) {
        const [x, z, yaw, , depth] = apartmentWings[index]!;
        const north = apartmentWing(index) === "北翼";
        c.place(x, z, yaw);
        for (const [givenU, offset, hex] of samples) {
          const u = number === 9 && !north ? -givenU : givenU;
          expectPaving(u, depth / 2 + offset, hex);
        }
        for (const [v, blocked] of [
          [depth / 2 + 0.96, true],
          [depth / 2 + 4.91, false],
        ] as const) {
          const at = c.project(0, v);
          expect(c.game.solid(at.x, at.z, 0.34)).toBe(blocked);
        }
      }
    }
    for (const index of [17, 18, 21, 22]) {
      const [x, z, yaw, , depth] = apartmentWings[index]!;
      c.place(x, z, yaw);
      const front = depth / 2;
      const north = apartmentWing(index) === "北翼";
      if (apartmentNumbers[index] === 1) {
        expectPaving(north ? -2.75 : 2.75, front + 5.5, "#a46e58");
        if (north) {
          const { search } = floorAt(-1.56, front + 6.13);
          expect(visibleHits(search)[0]?.object).not.toBe(additions[0]!);
        } else {
          expectPaving(1.56, front + 6.13, "#a46e58");
        }
      } else {
        expectPaving(0.84, front + 5.2, north ? "#8c8881" : "#bfbab0");
        expectPaving(0, front + 5.55, north ? "#bfbab0" : "#8c8881");
      }
      const door = c.project(0, front + 0.96);
      expect(c.game.solid(door.x, door.z, 0.34)).toBe(true);
      for (let v = 2; v < 6.4; v += 0.32) {
        const point = c.project(0, front + v);
        expect(c.game.solid(point.x, point.z, 0.34)).toBe(false);
      }
    }
    for (const {
      number,
      lot: [x, z, yaw, width],
    } of galleries) {
      if (number !== 1 && number !== 3 && number !== 7 && number !== 8) continue;
      c.place(x, z, yaw);
      // The east gardens leave a passage beside the existing tree roots.
      for (let u = -width / 2 - 1; u <= width / 2 + 1; u += 0.2) {
        const point = c.project(u, -0.84);
        expect(c.game.solid(point.x, point.z, 0.45)).toBe(false);
      }
      if (number === 1) expectPaving(0.3, 0, "#a46e58", 0.043);
      if (number === 1 || number === 3) continue;
      const [u, v] = number === 7 ? [0, -0.84] : [width / 2 + 0.55, -0.92];
      const { search } = floorAt(u, v);
      const [hit] = visibleHits(search);
      expect(hit?.object).toBe(additions[0]!);
    }
  });
}
