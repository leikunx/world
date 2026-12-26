import { expect, test } from "bun:test";
import { walks } from "../src/covered-plan";
import { laterBend } from "../src/edition";
import { bridge } from "../src/fixtures";
import { local, theta } from "../src/site";
import { wallBridgeApproach, wallPortal, wallRoad } from "../src/wall-plan";
import { westLaneJoin } from "../src/west-court-plan";
import { placeWhite } from "../src/white-layout";

const close = (a: number, b: number) => Math.abs(a - b) < 1e-8;

test("the white model shows the raised north gallery crossing and its open road", () => {
  const slabs: { x: number; y: number; z: number; w: number; h: number; d: number; yaw: number }[] =
    [];
  placeWhite({}, (key, _color, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, angle = 0) => {
    if (key !== "slab") return;
    const [u, v] = local([x, z]);
    slabs.push({ x: u, y, z: v, w, h, d, yaw: angle + theta });
  });

  const { x, z, half, step, bays } = walks[0];
  const ordinaryRoof = slabs.filter((p) => close(p.x, x) && close(p.y - p.h / 2, 3.97) && p.w > 4);
  if (!laterBend) {
    expect(ordinaryRoof).toHaveLength(1);
    expect(ordinaryRoof[0]!.d).toBeCloseTo(Math.abs(step) * bays + 1, 8);
    return;
  }

  for (const side of [-1, 1]) {
    const piers = slabs.filter((p) => close(p.x, x + side * half) && close(p.y - p.h / 2, 0));
    for (const end of [wallPortal.north, wallPortal.south]) {
      const pier = piers.find((p) => close(p.z, end));
      expect(pier).toMatchObject({ h: wallPortal.beamBottom, d: wallPortal.width });
    }
    expect(piers.some((p) => close(p.z, z + 5 * step))).toBeFalse();
    for (const p of piers.filter(
      (p) => p.z > wallPortal.north - 0.5 && p.z < wallPortal.south + 0.5,
    )) {
      expect(p.z + p.d / 2 <= wallRoad.north || p.z - p.d / 2 >= wallRoad.south).toBeTrue();
    }
  }

  expect(ordinaryRoof).toHaveLength(2);
  expect(ordinaryRoof[0]!.z + ordinaryRoof[0]!.d / 2).toBeCloseTo(wallPortal.north, 8);
  expect(ordinaryRoof[1]!.z - ordinaryRoof[1]!.d / 2).toBeCloseTo(wallPortal.south, 8);
  const beam = slabs.find((p) => close(p.x, x) && close(p.z, bridge.z) && p.w > 4);
  expect(beam && beam.y - beam.h / 2).toBeCloseTo(wallPortal.beamBottom, 8);
  expect(beam && beam.y + beam.h / 2).toBeCloseTo(wallPortal.beamTop, 8);

  const road = slabs.find(
    (p) =>
      close(p.z, bridge.z) &&
      close(p.x - p.w / 2, westLaneJoin.west) &&
      close(p.x + p.w / 2, wallBridgeApproach.east),
  );
  expect(road?.d).toBeCloseTo(wallRoad.south - wallRoad.north, 8);
  expect(road && road.y + road.h / 2).toBeCloseTo(wallRoad.top, 8);
  for (const sampleZ of [wallRoad.north + 0.02, bridge.z, wallRoad.south - 0.02]) {
    const covering = slabs.find((p) => {
      if (p.y >= 1 || p.y + p.h / 2 <= wallRoad.top + 1e-8) return false;
      const dx = x - p.x;
      const dz = sampleZ - p.z;
      return (
        Math.abs(dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) <= p.w / 2 &&
        Math.abs(dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) <= p.d / 2
      );
    });
    expect(covering).toBeUndefined();
  }
});
