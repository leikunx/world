import { expect, test } from "bun:test";
import type { StampPorch } from "../../backend-service/landmarks";
import { simingSites } from "../../backend-service/social-server";
import { around, siteById } from "../../backend-service/social-sites";
import { Game } from "../src/pages/home/game";
import {
  haiyunWingPorch,
  haiyunWingStampApproach,
  haiyunWingStampAt,
} from "../src/pages/home/haiyun-wing-stamps";
import { haiyunWings } from "../src/pages/home/haiyun-wings";
import { passportArrivalSite, passportCandidates } from "../src/pages/home/passport-approach";

const wingKeys = [
  "haiyun-2",
  "hy-20",
  "haiyun-4",
  "hy-24",
  "haiyun-5",
  "hy-26",
  "haiyun-6",
  "hy-1",
  "haiyun-7",
  "hy-3",
  "haiyun-8",
  "hy-27",
  "haiyun-9",
  "hy-5",
  "haiyun-10",
  "hy-7",
  "haiyun-11",
  "haiyun-12",
  "haiyun-13",
  "hy-28",
  "haiyun-14",
  "hy-30",
  "haiyun-15",
  "haiyun-16",
  "hy-11",
  "haiyun-17",
  "hy-13",
  "haiyun-18",
];

function projectedRange(porch: StampPorch, x: number, z: number) {
  const origin = porch.x * x + porch.z * z;
  const along = porch.sin * x + porch.cos * z;
  const breadth = porch.halfWidth * Math.abs(porch.cos * x - porch.sin * z);
  const first = porch.start * along;
  const last = porch.end * along;
  return [
    origin + Math.min(first, last) - breadth,
    origin + Math.max(first, last) + breadth,
  ] as const;
}

function overlap(a: StampPorch, b: StampPorch) {
  return [a, b].every(({ sin, cos }) =>
    (
      [
        [sin, cos],
        [cos, -sin],
      ] as const
    ).every(([x, z]) => {
      const [aStart, aEnd] = projectedRange(a, x, z);
      const [bStart, bEnd] = projectedRange(b, x, z);
      return Math.max(aStart, bStart) <= Math.min(aEnd, bEnd);
    }),
  );
}

function footPose(game: Game, x: number, z: number, yaw = 0) {
  game.player = { x, z, yaw };
  return {
    x,
    z,
    y: game.height,
    yaw,
    speed: 0,
    mode: "foot",
    avatar: "lanyu",
    skin: 0,
    electric: false,
  } as const;
}

test("every recorded wing and single-block entrance keeps its key and a unique porch", () => {
  const declared = haiyunWings.map(({ key }) => key);
  expect(new Set(declared).size).toBe(declared.length);
  for (const key of wingKeys) expect(declared).toContain(key);
  const game = new Game();
  for (const {
    key,
    approach: { x, z },
  } of haiyunWings) {
    const site = siteById(key)!;
    expect(site?.key).toBe(key);
    expect(haiyunWingStampAt(x, z), key).toBe(key);
    const point = footPose(game, x, z);
    const nearby = around(point).map((entry) => entry.site);
    expect(simingSites.near(key, point), key).toBe(true);
    expect(passportCandidates(game, nearby).preferred, key).toBe(site);
  }
  const porches = declared.map((key) => ({ key, frame: haiyunWingPorch(key)! }));
  for (const [index, a] of porches.entries()) {
    for (const b of porches.slice(index + 1)) {
      expect(overlap(a.frame, b.frame), `${a.key}, ${b.key}`).toBe(false);
    }
  }
});

test("20th review interior-court poses offer only the actual porch's stamp", () => {
  const game = new Game();
  for (const [x, z, key] of [
    [1210.22, -415.32, "haiyun-8"],
    [1211.3, -413.43, "hy-27"],
    [1184.15, -475.85, "haiyun-7"],
    [1185.16, -474.04, "hy-3"],
    [1153.34, -526.41, "haiyun-6"],
    [1048.42, -532.09, "haiyun-4"],
    [995.57, -561.18, "haiyun-2"],
    [1121.01, -648.01, "hy-28"],
  ] as const) {
    expect(wingKeys.filter((k) => haiyunWingStampApproach(k, x, z))).toEqual([key]);
    const site = siteById(key)!;
    const nearby = around(footPose(game, x, z, Math.PI)).map((entry) => entry.site);
    const candidates = passportCandidates(game, nearby);
    expect(candidates.preferred, key).toBe(site);
    expect(passportArrivalSite(key, candidates.sites), key).toBe(site);
  }
});

test("guided walks between wings stop within the selected porch's stamp area", () => {
  const game = new Game();
  for (const [x, z, key] of [
    [995.96, -560.54, "haiyun-2"],
    [1001.66, -557.06, "hy-20"],
    [1049, -531.23, "haiyun-4"],
    [1056.61, -528.98, "hy-24"],
    [1153.65, -527.38, "haiyun-6"],
    [1149.8, -533.46, "hy-1"],
    [1275.1, -537.06, "haiyun-9"],
    [1278.43, -532.09, "hy-5"],
    [1238.05, -585.03, "haiyun-10"],
    [1240.24, -580.56, "hy-7"],
    [1110.38, -651.69, "haiyun-13"],
    [1120.01, -649.54, "hy-28"],
    [1172.42, -672.43, "haiyun-14"],
    [1177.09, -668.73, "hy-30"],
  ] as const) {
    const point = footPose(game, x, z);
    expect(haiyunWingStampAt(x, z), key).toBe(key);
    expect(simingSites.near(key, point), key).toBe(true);
    const nearby = around(point).map(({ site }) => site);
    const candidates = passportCandidates(game, nearby, key);
    expect(candidates.preferred?.key, key).toBe(key);
    expect(passportArrivalSite(key, candidates.sites)?.key, key).toBe(key);
  }
});

test("20th review fence, rear windows and street poses cannot award a residential stamp", () => {
  const game = new Game();
  for (const [x, z, staleKey] of [
    [1206.7, -384.66, "hy-27"], // approach outside the 8 fence
    [1217.57, -392.89, "hy-27"], // P421 from the street-facing rail
    [1210.63, -414.44, "haiyun-8"], // before picking a side of the shared court
    [1197.28, -453.17, "hy-3"], // P411 rear windows
    [1156.5, -575.48, "hy-1"], // another 60 m to the 6 court
    [1172.55, -550.72, "haiyun-6"], // outside the 6 court
    [1123.08, -512.29, "haiyun-6"], // 331 exterior viewpoint
    [1142.07, -515.3, "haiyun-6"], // C310 AED building reference
    [1084.77, -506.01, "hy-24"], // another 45 m to the 4 court
    [997.41, -547.75, "haiyun-2"], // another 14 m to the 2 entrance
    [1292.86, -502.71, "hy-5"], // 9 from across the road
    [1253.55, -531.32, "hy-7"], // 10 from beside a low wall
    [1104.09, -638.66, "hy-28"], // 13 along the outside end of the wing
  ] as const) {
    const stale = siteById(staleKey)!;
    const point = footPose(game, x, z);
    expect(haiyunWingStampAt(x, z), staleKey).toBeUndefined();
    expect(simingSites.near(staleKey, point), staleKey).toBe(false);
    const nearby = around(point).map((entry) => entry.site);
    expect(nearby, staleKey).not.toContain(stale);
    const current = passportCandidates(game, [...nearby, stale], staleKey);
    expect(current.sites, staleKey).not.toContain(stale);
    expect(passportArrivalSite(staleKey, current.sites), staleKey).toBeUndefined();
  }
});
