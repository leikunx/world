import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
const view = (name) =>
  JSON.parse(
    readFileSync(
      new URL(
        "../../../test/dataset/003-爱秋体育馆/02-标准视图/" + name + "/相机参数.json",
        import.meta.url,
      ),
    ),
  );
const first = view("03-台阶第一人称"),
  aerial = view("01-西南航拍");
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--enable-unsafe-swiftshader", "--js-flags=--optimize-for-size"],
});
try {
  const [width, height] = first.分辨率;
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:3023/?view=first&place=gym&prefetch=0&audit=1");
  await page.waitForFunction(
    () =>
      window.xaReview?.scene.getObjectByName("aiqiuDetails") &&
      document.body.dataset.mode === "walk",
  );
  const pose = () =>
    page.evaluate(() => {
      const { scene, camera } = window.xaReview;
      return scene.getObjectByName("aiqiuDetails").worldToLocal(camera.position.clone()).toArray();
    });
  const start = await pose();
  const actual = await page.evaluate(() => {
    const { camera, scene } = window.xaReview;
    return [
      camera.position.x,
      camera.position.y - scene.getObjectByName("aiqiuDetails").position.y,
      camera.position.z,
      camera.fov,
    ];
  });
  assert.equal(actual[3], first.垂直视野度);
  assert.ok(first.位置.every((v, i) => Math.abs(v - actual[i]) < 0.1));
  console.log(start);
  assert.ok(start[2] > 55 && Math.abs(start[0]) < 2);
  await page.screenshot({ path: join(process.argv[2], "stairs.png") });
  async function walkTo(limit) {
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(
        (z) => {
          const { scene, camera } = window.xaReview;
          return scene.getObjectByName("aiqiuDetails").worldToLocal(camera.position.clone()).z < z;
        },
        limit,
        { timeout: 40000 },
      );
    } finally {
      await page.keyboard.up("w");
    }
  }
  await walkTo(45);
  await page.locator("#toast").waitFor({ state: "hidden" });
  const entrance = await page.evaluate(() => {
    const { scene, camera } = window.xaReview;
    const sign = scene.getObjectByName("AiqiuSign");
    const corners = [];
    const pos = sign.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const pt = sign
        .localToWorld(camera.position.clone().fromBufferAttribute(pos, i))
        .project(camera);
      const x = ((pt.x + 1) * innerWidth) / 2,
        y = ((1 - pt.y) * innerHeight) / 2;
      corners.push({ x, y, depth: pt.z, element: document.elementFromPoint(x, y)?.tagName });
    }
    return corners;
  });
  const mid = await pose();
  writeFileSync(join(process.argv[2], "entrance.json"), JSON.stringify({ mid, entrance }));
  await page.screenshot({ path: join(process.argv[2], "entrance.png") });
  assert.ok(mid[2] > 43 && mid[2] < 45);
  assert.ok(
    entrance.every(
      (p) => p.x > 0 && p.x < width && p.y > 0 && p.y < height && Math.abs(p.depth) < 1,
    ),
  );
  assert.equal(entrance.length, 4);
  assert.ok(entrance.every((point) => point.element === "CANVAS"));
  const xs = entrance.map((point) => point.x);
  assert.ok(Math.max(...xs) - Math.min(...xs) > width * 0.25);
  await walkTo(41);
  await page.screenshot({ path: join(process.argv[2], "platform.png") });
  const end = await pose();
  console.log(end);
  assert.ok(Math.abs(end[0]) < 2 && end[2] > 38 && Math.abs(end[1] - start[1] - 5.05) < 0.4);
  await page.setViewportSize({ width: aerial.分辨率[0], height: aerial.分辨率[1] });
  const diagnostic = JSON.parse(
    readFileSync(
      new URL("../../../test/dataset/003-爱秋体育馆/07-测试用例/航拍诊断.json", import.meta.url),
    ),
  );
  for (const [name, spec] of [
    ["aerial", aerial],
    ["diagnostic", { ...aerial, ...diagnostic.候选机位 }],
  ]) {
    const projected = await page.evaluate(
      ({ spec, points }) => {
        const { scene, camera, frames, renderer } = window.xaReview;
        const part = scene.getObjectByName("aiqiuDetails");
        const local = (p) => part.localToWorld(camera.position.clone().fromArray(p));
        camera.position.copy(local(spec.位置));
        camera.lookAt(local(spec.目标));
        camera.aspect = spec.分辨率[0] / spec.分辨率[1];
        camera.fov = spec.垂直视野度;
        camera.updateProjectionMatrix();
        frames.draw();
        renderer.render(scene, camera);
        return points.map(([x, y, z, u, v]) => {
          const p = local([x, y, z]).project(camera);
          return { x: (1 + p.x) * 320, y: ((1 - p.y) * 1365 * 320) / 2048, u, v };
        });
      },
      { spec, points: diagnostic.控制点 },
    );
    const rms = Math.sqrt(
      projected.reduce((s, p) => s + (p.x - p.u) ** 2 + (p.y - p.v) ** 2, 0) / projected.length,
    );
    assert.ok(Number.isFinite(rms));
    writeFileSync(
      join(process.argv[2], name + ".json"),
      JSON.stringify({ rms, projected }, null, 2),
    );
    await page.screenshot({ path: join(process.argv[2], name + ".png") });
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
