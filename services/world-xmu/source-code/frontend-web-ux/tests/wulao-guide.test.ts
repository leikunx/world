import { expect, test } from "bun:test";
import { Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { wulaoGuideAt, wulaoTrail, wulaoTrailhead } from "../src/pages/home/wulao-guide";
import { wulaoPath } from "../src/pages/home/wulao-path";
import { wulaoSigns } from "../src/pages/home/wulao-signs";

test("五老峰 · directory points just below the first stair, separate from the east gate", () => {
  const { arrival, x, foot } = wulaoTrail;
  expect(wulaoTrailhead.name).toBe("五老峰山道入口");
  expect(wulaoTrailhead.aliases).toContain("五老峰登山口");
  expect(wulaoTrailhead.aliases).toContain("五老");
  expect(wulaoTrailhead.aliases).not.toContain("五老峰后门");
  expect(wulaoTrailhead.walk).toEqual([arrival.x, arrival.z]);
  expect(arrival.x).toBe(x);
  expect(arrival.z).toBeGreaterThan(foot);
  expect(wulaoGuideAt({ x: -201.2, z: -806.1 }, 0)).toBeUndefined();
});

test("五老峰 · guidance names the approach, climb, current stair end and descent", () => {
  expect(wulaoGuideAt({ x: -850.7, z: -925.73 }, 0)).toMatchObject({
    name: "五老峰山道入口",
    stage: "entrance",
    area: "南普陀寺",
  });
  expect(wulaoGuideAt({ x: -849.06, z: -948.97 }, -Math.PI * 2)?.hint).toContain("沿石阶上行");
  expect(wulaoGuideAt({ x: -849.09, z: -973.54 }, Math.PI)?.hint).toContain("沿石阶下行");
  expect(wulaoGuideAt({ x: -849.09, z: -973.54 }, -Math.PI * 3)?.hint).toContain("扶栏在右侧");
  expect(wulaoGuideAt({ x: -849.1, z: -1000.31 }, 0)).toMatchObject({
    name: "五老峰 · 石阶尽头",
    stage: "end",
    area: "南普陀寺",
  });
  expect(wulaoGuideAt({ x: -849.1, z: -993.93 }, Math.PI)?.hint).toContain("沿原阶下行返回");
  expect(wulaoGuideAt(wulaoTrail.arrival, Math.PI)?.hint).toContain("沿南侧来路下山");
  expect(wulaoGuideAt({ x: -843, z: -961 }, 0)).toBeUndefined();
  expect(wulaoGuideAt({ x: -849, z: -1003 }, 0)).toBeUndefined();
});

test("五老峰 · boards face their viewers and leave the stair lanes clear", () => {
  const c = new Campus(new Scene(), new Game());
  c.base = 0;
  wulaoPath(c);
  c.place(-600, -450, 0.8);
  c.base = 12;
  c.lot = "adjacent-lot";
  const before = c.game.obstacles.length;
  wulaoSigns(c);
  expect([c.ox, c.oz, c.axis, c.base, c.lot]).toEqual([-600, -450, 0.8, 12, "adjacent-lot"]);
  expect(c.game.obstacles).toHaveLength(before + 3);
  expect(c.scene.children).toHaveLength(6);

  for (const [id, low, high] of [
    ["trailhead", [-859.22, -914.28], [-849, -933]],
    ["halfway", [-849, -953], [-849, -966]],
    ["stairs-end", [-849, -983], [-849.1, -1000.31]],
  ] as const) {
    const faces = c.scene.children.filter((child) => child.name === "wulao-" + id);
    expect(faces).toHaveLength(2);
    for (const [i, [x, z]] of [low, high].entries()) {
      const face = faces[i]!;
      const normal = new Vector3(0, 0, 1).applyQuaternion(face.quaternion);
      const gaze = new Vector3(x - face.position.x, 0, z - face.position.z).normalize();
      expect(normal.dot(gaze)).toBeGreaterThan(0.62);
    }
  }

  for (const x of [-850, -849, -848])
    for (let z = -1000.3; z < -924.5; z += 0.34) expect(c.game.solid(x, z, 0.34)).toBe(false);
});
