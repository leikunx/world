import { expect, test } from "bun:test";
import { around, byKey, stampRange } from "../../backend-service/social-sites";
import { museumApproach, museumWalk } from "../src/pages/home/museum-approach";

const luxun = "b382375";
const history = "b382373";

// These positions are from the two doorway walks and the plaque-facing road.
const positions = [
  ["west sign", -925.69, -226.09, luxun],
  ["stand in front of west plaque", -926.879, -225.7596, luxun],
  ["east sign", -922.71, -224.61, luxun],
  ["central steps", -924.4, -225.47, luxun],
  ["road opposite the plaque", -925.4, -218.27, luxun],
  ["west arcade", -928.43, -225.19, undefined],
  ["east wing", -916.5, -220.9, undefined],
  ["far edge of the road", -930.63, -212.89, undefined],
  ["behind the entrance", -923.43, -228.29, undefined],
  ["central Qunxian arcade", -975.6, -249.21, history],
  ["Qunxian forecourt", -978.39, -242.28, history],
  ["statue plaza", -988.52, -225.97, undefined],
] as const;

for (const [name, x, z, site] of positions) {
  test(`museum approach at the ${name}`, () => {
    expect(museumApproach(x, z)).toBe(site);
    if (site) expect(around({ x, z, y: 6 }).map((match) => match.site.key)).toContain(site);
  });
}

test("museum names share their host doorway and face the modeled entrance", () => {
  for (const [pin, site, entranceX, entranceZ] of [
    ["m389792", luxun, -924.704, -225.572],
    ["m389666", history, -977, -250],
  ] as const) {
    const walk = museumWalk(pin)!;
    expect(walk).toEqual(museumWalk(site)!);
    expect(museumApproach(walk.x, walk.z)).toBe(site);
    expect(walk.entrance.x).toBeCloseTo(entranceX, 2);
    expect(walk.entrance.z).toBeCloseTo(entranceZ, 2);
    const dx = walk.entrance.x - walk.x;
    const dz = walk.entrance.z - walk.z;
    expect(Math.atan2(dx, -dz)).toBeCloseTo(walk.yaw, 8);
    expect(Math.hypot(dx, dz)).toBeGreaterThan(6);
  }
  expect(museumWalk("qunxian")).toBeUndefined();
  expect(museumWalk("stop-9")).toBeUndefined();
});

test("the doorway priority is separate from the existing stamp range and cluster stamp", () => {
  const { x, z } = museumWalk(luxun)!;
  const reachable = around({ x, z, y: 6 });
  expect(reachable[0]?.site.key).toBe(history);
  expect(reachable.find((match) => match.site.key === luxun)?.d).toBeLessThan(stampRange);
  expect(
    around({ x, z, y: byKey.get(luxun)!.ceiling + 1 }).map((match) => match.site.key),
  ).not.toContain(luxun);
  const plaza = around({ x: -988.52, z: -225.97, y: 6 }).map((match) => match.site.key);
  expect(plaza).toContain("stop-9");
  expect(plaza).not.toContain(luxun);
});
