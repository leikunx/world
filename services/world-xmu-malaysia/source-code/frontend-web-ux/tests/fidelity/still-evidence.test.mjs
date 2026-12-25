import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { loadCampus } from "./score.mjs";
import { supplementalObservations } from "./verify-supplement.mjs";
import { attachHistory } from "./revisions.mjs";

const live = loadCampus({ verifyMedia: false });
const source = (path) => JSON.parse(readFileSync(new URL("../../../../" + path, import.meta.url)));
const receipt = source("not-code/resources/地点实拍/公开地点复核-20261225.json");

test("location-page photographs have an independent public trail and do not count corroborating images", () => {
  const views = live.supplement["211"].取景;
  const photos = receipt.实拍.filter((p) => p.关联地点 === "211");
  expect(photos).toHaveLength(5);
  const metadata = [...receipt.实拍, ...receipt.交叉复核];
  expect(new Set(metadata.map((r) => r.公开照片标识)).size).toBe(metadata.length);
  for (const pic of photos) {
    const view = Object.values(views).find((s) => s.实拍 === pic.编号);
    expect(view.原图SHA256).toBe(pic.版本);
    expect(view.相机.原始宽高).toEqual(pic.宽高);
    expect(pic.地点地址).toContain("A3 Library Cafe");
    expect(pic.出处.startsWith("https://www.google.com/maps/")).toBe(true);
    expect(pic.授权).toContain("仅限本机");
    expect(pic.采集工具).toContain("Playwright Extension");
    expect(pic.页面截图摘要).toMatch(/^[0-9a-f]{64}$/);
    expect(pic.路径).toContain("/本机原图/");
    const [x, y, r, b] = pic.网页截图取图像素;
    expect([r - x, b - y]).toEqual(pic.宽高);
    expect(pic.实拍日期).toBeNull();
  }
  for (const other of receipt.交叉复核)
    expect(Object.values(views).some((v) => v.实拍 === other.编号)).toBe(false);
});

test("registered receipts cannot be repurposed as additional views", () => {
  const files = live.contract.history.map((k) => source("test/dataset/" + k));
  const row = files.at(-1);
  expect(row.核对记录.length).toBeGreaterThanOrEqual(6);
  const copy = structuredClone(files);
  copy.at(-1).核对记录.pop();
  expect(() => attachHistory(structuredClone(live), copy)).toThrow();
});

function fixture() {
  const place = live.supplement["219"],
    key = "219-vestibule",
    v = place.取景[key],
    p = v.定点实拍.站位;
  const t = place.待补转实证["动作-1"].实走;
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw);
  const height = 1.536;
  const walk = {
    evidence: "clinic-walk",
    metres: 29,
    elapsed: 21000,
    drift: 0.0001,
    collisions: t.碰撞.map((name, i) => ({ name, ms: 3500 + i * 6500, clearance: 0.295 })),
    samples: Object.fromEntries(
      t.行走画面.map((k, i) => [k, { image: k + "-image", ms: 3500 + i * 6500, name: t.碰撞[i] }]),
    ),
  };
  const run = {
    html: "local-build",
    browser: "local-browser",
    rooms: [{ id: "219", cameras: [], walk }],
    evidence: {
      [key]: "door-image",
      "supplement.json": "pair-ledger",
      "walk-219": "clinic-walk",
      ...Object.fromEntries(t.行走画面.map((k) => [k, k + "-image"])),
    },
    supplement: {
      html: "local-build",
      browser: "local-browser",
      dataset: live.contract.sha256,
      pairs: [
        {
          key,
          room: "219",
          photo: v.实拍,
          source: v.原图SHA256,
          image: "door-image",
          angles: [v.方位, v.俯角],
          centreErrorPx: 0.00008,
          MAE: 10,
          height,
          still: structuredClone(v.定点实拍),
          transform: [
            [c, 0, s, p.x],
            [0, 1, 0, p.floor + height],
            [-s, 0, c, p.z],
            [0, 0, 0, 1],
          ],
        },
      ],
      ratings: {
        219: Object.fromEntries(
          Object.keys(place.待补转实证).map((k) => [k, ["通过", "单元测试夹具"]]),
        ),
      },
    },
  };
  return [run, { ...live, supplement: { 219: place } }];
}
test("a still cannot substitute for a walk, another photograph or a different lens centre", () => {
  const [sample, campus] = fixture();
  const rows = supplementalObservations(sample, campus);
  expect(rows).toHaveLength(4);
  expect(rows.find((o) => o.编号 === "动作-1").证据.split("、")).toEqual([
    "219-vestibule",
    "219-out-0",
    "219-out-1",
    "219-out-2",
    "walk-219",
  ]);
  for (const change of [
    (p) => (p.source = "0".repeat(64)),
    (p) => (p.image = "other"),
    (p) => (p.photo = "ELEC-Poster"),
    (p) => (p.still.站位.x += 0.01),
    (p) => (p.still.站位.pitch += 0.02),
    (p) => (p.still.水平视野估计度 += 1),
    (p) => (p.transform[2][3] += 0.021),
    (p) => (p.transform[0][0] = NaN),
    (p) => (p.height += 0.003),
    (p) => (p.centreErrorPx = 0.022),
    (p) => (p.still.取图像素 = [1, 2, 11, 15]),
    (p) => (p.still.地平线倾角估计度 += 3),
  ]) {
    const copy = structuredClone(sample);
    change(copy.supplement.pairs[0]);
    expect(() => supplementalObservations(copy, campus)).toThrow();
  }
  for (const change of [
    (a) => delete a.evidence["walk-219"],
    (a) => (a.evidence["walk-219"] = "walk-216"),
    (a) => delete a.evidence["219-out-1"],
    (a) => (a.evidence["219-out-2"] = a.evidence["219-out-1"]),
    (a) => a.rooms[0].walk.collisions.reverse(),
    (a) => (a.rooms[0].walk.metres = 0),
    (a) => (a.rooms[0].walk.samples["219-out-1"].ms += 121),
    (a) => (a.rooms[0].walk.drift = 0.46),
    (a) => a.supplement.pairs.pop(),
    (a) => a.supplement.pairs.push(a.supplement.pairs[0]),
    (a) => a.rooms.pop(),
  ]) {
    const copy = structuredClone(sample);
    change(copy);
    expect(() => supplementalObservations(copy, campus)).toThrow();
  }
});

test("the public tour keeps one distinct dated capture per recorded angle", () => {
  const tour = source("not-code/resources/地点实拍/校园导览实拍-20261225.json");
  const pictures = tour.实拍;
  const shots = new Set(),
    times = new Set();
  for (const p of pictures) {
    const id = p.关联地点;
    const entries = Object.values(live.supplement[id].取景).filter((v) => v.实拍 === p.编号);
    expect(entries).toHaveLength(1);
    const v = entries[0];
    expect(v.定点实拍.站位.floor).toBe(0);
    expect(v.原图SHA256).toEqual(p.版本);
    expect(v.相机.原始宽高).toEqual(p.宽高);
    expect(p.页面视频区域.slice(2)).toEqual(p.宽高);
    expect(p.页面截图摘要).toMatch(/^[a-f0-9]{64}$/);
    expect(p.画面解码尺寸[0]).toBeGreaterThanOrEqual(640);
    expect(p.原图网址).toBe(
      "https://www.youtube.com/watch?v=6S1DqTAh0AI&t=" + Math.floor(p.片内秒) + "s",
    );
    expect(p.片内秒).toBeGreaterThan(0);
    expect(p.片内秒).toBeLessThan(p.时长秒);
    expect(p.路径).toContain("/本机原图/");
    expect(p.采集工具).toContain("Playwright Extension");
    expect(p.实拍日期).toBeNull();
    expect(Date.parse(p.发布时间)).toBeLessThan(Date.parse(p.采集日期));
    expect(p.授权).toContain("未取得再分发许可");
    times.add(p.片内秒);
    shots.add(p.版本);
  }
  expect(pictures).toHaveLength(9);
  expect(times.size).toBe(pictures.length);
  expect(shots.size).toBe(pictures.length);
});
