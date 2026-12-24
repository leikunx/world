// Use the shipping byte decoder on the actual split files. Do not regenerate
// references or read Blender data here. All evidence stays outside the service.
import { resolve } from "node:path";
import { readFileSync, readdirSync, mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { strict as assert } from "node:assert";
import { decode } from "../../mesh";
import { digest } from "../../../development-automation/parts";
const base = resolve(import.meta.dir, "../../../..");
const out = process.env.SJTU_TEST_OUTPUT;
if (!out || resolve(out).startsWith(base)) throw Error("Set SJTU_TEST_OUTPUT outside the service");
const data = resolve(base, "test/dataset");
const json = (...path: string[]) => JSON.parse(readFileSync(resolve(...path), "utf8"));
mkdirSync(out, { recursive: true });
const names = new Set<number>();
const seen = new Map<number, string[]>();
for (const { name, urls, hash } of json(base, "dist/resources.json")) {
  if (!/^(gate|cell-\d+)\.bin$/.test(name)) continue;
  const bytes = Buffer.concat(
    urls.map((url: string) => readFileSync(resolve(base, "dist/client", url))),
  );
  assert.equal(digest(bytes), hash);
  const blob = gunzipSync(bytes);
  for (const block of decode(blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.length))) {
    const { position, color, index } = block;
    for (const { site, start, end } of block.spans) {
      const dest = resolve(out, site + ".mesh");
      if (!names.has(site)) {
        writeFileSync(dest, "");
        names.add(site);
        seen.set(site, []);
      }
      seen.get(site)!.push(name);
      // Triangles in Three.js coordinates with one sRGB + surface class per face.
      const result = Buffer.alloc(((end - start) / 3) * 40);
      let i = 0;
      for (let j = start; j < end; j += 3) {
        const col = color.subarray(4 * index[j], 4 * index[j] + 4);
        for (let k = j; k < j + 3; k++) {
          const v = index[k];
          for (let q = 0; q < 3; q++) i = result.writeFloatLE(position[v * 3 + q], i);
          for (let q = 0; q < 4; q++)
            if (col[q] !== color[4 * v + q]) throw Error("Non-uniform palette");
        }
        result.set(col, i);
        i += 4;
      }
      appendFileSync(dest, result);
    }
  }
}
const sites = json(data, "索引.json").地点;
const sources = new Map<string, number>();
const baseline = [];
const checks = [];
for (const { 编号: id, 目录: dir } of sites) {
  assert(names.has(+id));
  const here = resolve(data, dir);
  const p = json(here, "地点.json");
  for (const part of p.网格键) if (!sources.has(part)) sources.set(part, +id);
  const parts = Array.from(new Set<number>(p.网格键.map((x: string) => sources.get(x))));
  const views = readdirSync(resolve(here, "02-标准视图"))
    .filter((x) => /^\d\d-/.test(x))
    .sort()
    .map((view) => {
      const ref = resolve(here, "02-标准视图", view);
      const [test] = json(ref, "验收标准.json");
      checks.push({ 地点: id, 编号: test.编号, 维度: test.维度, 等级: "C", 状态: "未验证" });
      return { key: test.编号, name: view, camera: json(ref, "相机参数.json") };
    });
  for (const test of json(here, "06-验收标准/共用.json"))
    checks.push({ 地点: id, 编号: test.编号, 维度: test.维度, 等级: "C", 状态: "未验证" });
  checks.push({ 地点: id, 编号: "原始面材质", 维度: "材质", 等级: "C", 状态: "未验证" });
  checks.push({ 地点: id, 编号: "现地复核", 维度: "环境", 等级: "E", 状态: "未验证" });
  baseline.push({ id, dir, parts, views, blocks: seen.get(+id) });
}
assert.equal(names.size, 378);
assert.equal(baseline.flatMap((b) => b.views).length, 1967);
writeFileSync(resolve(out, "plan.json"), JSON.stringify(baseline));
writeFileSync(resolve(out, "pending.json"), JSON.stringify(checks));
const build = await Bun.build({
  entrypoints: [resolve(import.meta.dir, "projection.ts")],
  target: "browser",
  minify: true,
  format: "iife",
});
if (!build.success) throw new Error(build.logs.join("\n"));
writeFileSync(resolve(out, "projection.js"), await build.outputs[0].text());
console.log(
  "Prepared full resolution independent projection runs for",
  names.size,
  "sites and",
  checks.length,
  "checks",
);
