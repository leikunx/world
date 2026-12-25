import { expect, test } from "bun:test";
import { coachPose, overlaps } from "../src/pages/home/transit-fleet";
import { network, sample } from "../src/pages/home/transit-path";
import { terrainHeight } from "../src/pages/home/relief";

test("大南门 · 公交转入场站时车头、车尾都要避开校门步行落点和第一步", async () => {
  const routes = await Bun.file(new URL("../../../test/dataset/路线.json", import.meta.url)).json();
  const origin = routes.find((r: { 编号: string }) => r.编号 === "R03").路段[0].起点;
  expect(origin.定位键).toBe("b392865");
  const [x, z] = origin.入口米;
  // Include the first step from the pedestrian landing, not just the
  // centre point. On a bend the tail of a full-size bus swings out.
  const space = { x, z, dx: 0, dz: 1, y: terrainHeight(x, z), width: 1.65, half: 1.65 };
  const approaches = new Set<string>();
  for (const route of network().routes) {
    for (let s = 0; s < route.length; s += 0.5) {
      const p = sample(route, s);
      if (Math.abs(p.x - x) > 10 || Math.abs(p.z - z) > 10) continue;
      approaches.add(route.line.number);
      for (const dt of [0, 0.125, 0.25, 0.375]) {
        const pose = coachPose(route, s + dt, route.line.service === "校内" ? 0.69 : 1);
        expect(overlaps(pose, space, 0.34), route.line.number + " 路 " + (s + dt)).toBe(false);
      }
    }
  }
  expect(approaches.has("1")).toBe(true);
  expect(approaches.has("45")).toBe(true);
});
