import { expect, test } from "bun:test";
import { compareFrames, cameraError } from "./view-metrics.mjs";
import { verifyReader } from "./catalogue.mjs";
import { Matrix4 } from "three";

test("registered plates keep all headings, all five directions and every local image", () => {
  const index = verifyReader();
  expect(index.sites.length).toBe(79);
  expect(index.sites.reduce((n, p) => n + p.views.length, 0)).toBe(572);
  expect(index.sites.filter((p) => p.five)).toHaveLength(23);
  expect(index.walks).toHaveLength(24);
  expect(index.walks.flatMap((r) => r.actions)).toHaveLength(30);
  expect(new Set(index.walks.flatMap((r) => r.stops)).size).toBe(index.sites.length);
  expect(index.pending).toHaveLength(31);
}, 20000);

test("alpha cutoff, non-overlap penalty and mask preserve the foreground union", () => {
  const a = Buffer.from([255, 255, 255, 128, 0, 0, 0, 255, 255, 0, 0, 127, 0, 0, 0, 0]);
  const b = Buffer.from([255, 255, 255, 255, 0, 0, 0, 127, 0, 0, 0, 128, 255, 0, 0, 0]);
  const m = compareFrames(a, b, 2, 2);
  expect(m.union).toBe(3);
  expect(m.common).toBe(1);
  expect([...m.mask]).toEqual([255, 85, 170, 0]);
  expect(m.IoU).toBeCloseTo(1 / 3, 14);
  expect(m.RGB).toBeCloseTo(1 / 3, 14);
  expect([...m.diff]).toEqual([0, 0, 0, 255, 0, 0, 0, 0, 255, 0, 0, 0]);
  expect(() => compareFrames(Buffer.alloc(8), Buffer.alloc(8), 2, 1)).toThrow("Empty pair");
  expect(() => compareFrames(a, b, 3, 2)).toThrow();
  expect(() => compareFrames(a, b, 2, 2, 0)).toThrow();
});

test("local structure detects displacement even for identical mean colour and outline", () => {
  const a = Buffer.alloc(4 * 9 * 8, 255);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 4; i++) a.fill(0, 4 * (j * 9 + i), 4 * (j * 9 + i) + 3);
  const b = Buffer.from(a);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) b.fill(i < 4 ? 255 : 0, 4 * (j * 9 + i), 4 * (j * 9 + i) + 3);
  const same = compareFrames(a, a, 9, 8);
  expect(same.IoU).toBe(1);
  expect(same.RGB).toBe(1);
  expect(same.SSIM).toBeCloseTo(1, 9);
  const diff = compareFrames(a, b, 9, 8);
  expect(diff.IoU).toBe(1);
  expect(diff.RGB).toBeCloseTo(1 / 9, 12);
  const variance = 127.5 ** 2;
  expect(diff.SSIM).toBeCloseTo(
    ((8 * (58.5225 - 2 * variance)) / (58.5225 + 2 * variance) + 1) / 9,
    10,
  );
});

test("nine independent reprojections detect pose, viewport and scale errors", () => {
  const unit = new Matrix4().toArray();
  const cam = { 目标: [0, 0, 0], 分辨率: [1920, 1080] };
  const box = [
    [-2, -1, -1],
    [2, 1, 1],
  ];
  function run(camera, projection = unit, viewport = cam.分辨率) {
    return cameraError(
      cam,
      { 世界矩阵: unit, 投影矩阵: unit },
      { camera, projection, viewport },
      box,
    );
  }
  expect(run(unit)).toEqual({ count: 9, pixel: 0, matrix: 0, viewport: true });
  expect(run(unit, unit, [960, 540]).viewport).toBe(false);
  expect(run(new Matrix4().makeTranslation(0.01, 0, 0).toArray()).pixel).toBeCloseTo(9.6, 10);
  expect(run(unit, new Matrix4().makeScale(1.01, 1, 1).toArray()).pixel).toBeCloseTo(19.2, 10);
  expect(() => run([...unit.slice(0, 15), NaN])).toThrow();
});
