import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "bun:test";
const source = (file) =>
  JSON.parse(readFileSync(new URL("../../../../" + file, import.meta.url), "utf8"));
const folder = "not-code/resources/";
const proof = source(folder + "扩展复核-20261225.json");
const campus = source(folder + "校方全景/场景目录.json").场景;
const library = source(folder + "校方补充资料/图片目录.json").图像;
const tiles = source("data/survey/z19-sha256.json");

test("the public recheck covers every original XMUM image and locked map tile exactly once", () => {
  const images = [...proof.全景, ...proof.补充图片];
  assert.deepEqual(
    images.map((p) => p.编号),
    [...campus, ...library].map((p) => p.编号),
  );
  assert.equal(proof.全景.length, 227);
  assert.equal(proof.补充图片.length, 30);
  assert.equal(proof.地图图块.length, 140);
  const identifiers = new Map([...campus, ...library].map((p) => [p.编号, p.SHA256]));
  const seen = new Set();
  for (const item of [...images, ...proof.地图图块]) {
    assert(!seen.has(item.编号));
    seen.add(item.编号);
    assert.equal(item.原文件SHA256, identifiers.get(item.编号) ?? tiles[item.编号]);
    assert.match(item.RGBA像素SHA256, /^[a-f\d]{64}$/);
    assert(Number.isFinite(Date.parse(item.复核时间)));
    assert(["本机 RGBA", "浏览器 sRGB"].includes(item.解码方式));
  }
  assert.deepEqual(
    proof.地图图块.map((p) => p.编号),
    Object.keys(tiles).sort(),
  );
  assert.deepEqual(
    images.filter((p) => p.解码方式 === "浏览器 sRGB").map((p) => p.编号),
    ["咨询室4", "咨询室5"],
  );
});

test("the map level, campus, and publications agree with the public source catalogues", () => {
  const map = source(folder + "校方地图/图层.json");
  assert.equal(proof.校图操作.网址, map.来源);
  assert.equal(proof.校图操作.图层, map.图层);
  assert.deepEqual(proof.校图操作.层级, map.勘察.请求层级);
  const catalogues = new Set([
    ...source(folder + "校方补充资料/网页摘记.json").网页.map((p) => p.网址),
    ...source(folder + "校方补充资料/学生手册.json").手册.map((p) => p.来源),
  ]);
  assert.equal(proof.网页.length, catalogues.size);
  for (const p of proof.网页) {
    assert(catalogues.delete(p.网址), p.网址);
    assert(p.标题?.trim() && Number.isFinite(Date.parse(p.复核时间)));
  }
  assert.equal(catalogues.size, 0);
});
