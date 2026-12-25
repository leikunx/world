// Compile the small offline reader's index. Image bytes and canonical
// camera / rights records remain solely in the sealed dataset.
import assert from "node:assert/strict";
import { join, relative } from "node:path";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { readContract } from "./compare-dataset.mjs";

const root = join(import.meta.dir, "../../..");
const base = join(root, "test/dataset");
const read = (...p) => readFileSync(join(base, ...p), "utf8");
const json = (...p) => JSON.parse(read(...p));

// Files acquired after the freeze form a second, complete inventory.
// Check both inventories without re-sealing any test image or changing a score.
function verifySupplement(index, version) {
  const folder = join(root, "not-code/resources/补录");
  const catalogue = JSON.parse(readFileSync(join(folder, "清单.json"), "utf8"));
  assert.equal(catalogue.基准, version.版本);
  assert.equal(catalogue.根摘要, version.根摘要);
  const ids = new Set(index.地点.map((item) => item.编号));
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((file) => !file.isDirectory() && file.name !== ".DS_Store")
    .map((file) => {
      assert(file.isFile(), file.name);
      return relative(folder, join(file.parentPath, file.name)).split("\\").join("/");
    });
  assert.deepEqual(files.sort(), ["清单.json", ...catalogue.文件.map((row) => row.路径)].sort());
  for (const row of catalogue.文件) {
    assert(row.用途 && row.属性等级 && row.地点.length && row.地点.every((id) => ids.has(id)));
    const bytes = readFileSync(join(folder, row.路径));
    assert.equal(bytes.length, row.字节数, row.路径);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), row.SHA256, row.路径);
  }
}

// Design studies are dated, unverified suggestions. They have their own
// filter and hashes, and must never increase the reference view count.
function designs() {
  const panels = new Map(),
    digests = new Set();
  for (const [folder, n, count] of [
    [join(root, "data/survey/seedream"), 3, 4],
    [join(root, "not-code/resources/补录/即梦五视图"), 5, 10],
  ]) {
    const { images, model } = JSON.parse(readFileSync(join(folder, "index.json"), "utf8"));
    assert.equal(images.length, count);
    assert.equal(model, "Seedream 5.5");
    for (const image of images) {
      assert.match(image.file, /^[^/]+\.png$/);
      const path = join(folder, image.file);
      const data = readFileSync(path);
      assert.equal(createHash("sha256").update(data).digest("hex"), image.sha256);
      assert.equal(data.readUInt32BE(0), 0x89504e47);
      assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [2268, 972]);
      assert(image.prompt && !panels.has(image.id) && !digests.has(image.sha256));
      digests.add(image.sha256);
      panels.set(image.id, {
        file: relative(join(root, "not-code"), path).split("\\").join("/"),
        n,
        note: image.review ?? "早期三视图，未给出独立的左右两侧和屋顶。五个方向请看模型总览。",
      });
    }
  }
  return panels;
}

export function extractIndex() {
  const { places, version } = readContract();
  const index = json("../模型索引.json");
  const routes = json("路线.json");
  const users = json("用户角色.json");
  const actions = json("日常场景.json");
  verifySupplement(index, version);
  const studies = designs();
  const sheets = index.地点.map((e, i) => {
    const dir = e.目录;
    const record = json(dir, "地点.json");
    const blurb = read(dir, "README.md").split("\n\n")[1];
    const neighbor = json(dir, "04-周边环境/相邻地点.json").方位;
    const views = places[i].views.map((v) => {
      const view = "02-标准视图/" + v.id.slice(-2) + "-" + v.name;
      assert.equal(join(base, dir, view), v.dir);
      const c = json(dir, view, "相机参数.json");
      assert.deepEqual(c.分辨率, [1920, 1080]);
      return [v.name, c.投影 === "正交" ? 1 : 0];
    });
    if (e.五向正投影) {
      assert.deepEqual(
        views.slice(0, 5).map(([name]) => name),
        ["正面", "背面", "左侧", "右侧", "俯视"],
      );
      assert(views.slice(0, 5).every(([, ortho]) => ortho));
    }
    return {
      id: e.编号,
      name: record.名称,
      alias: e.别名.join(" "),
      type: record.类型,
      blurb,
      neighbor,
      gap: record.现实缺口,
      views,
      five: e.五向正投影,
      design: studies.get(e.定位键),
      links: e.关联路线,
    };
  });
  assert.equal(sheets.filter((p) => p.design && p.five).length, studies.size);
  return {
    version: version.版本,
    sites: sheets,
    walks: routes.map((r) => ({
      id: r.编号,
      name: r.名称,
      meters: Math.round(r.里程米),
      stops: r.地点,
      actions: actions
        .filter((a) => a.路线 === r.编号)
        .map((a) => [a.编号, users.find((u) => u.编号 === a.角色).角色, a.方向, a.动作]),
    })),
    pending: json("候选地点.json").map((r) => [r.编号, r.候选, r.原因, r.关联地点]),
  };
}
const path = join(root, "not-code/校园图志.html");
const pattern = /(<script type="application\/json" id="plates">)[\s\S]*?(<\/script>)/;
export function verifyReader(refresh = false) {
  const html = readFileSync(path, "utf8");
  assert.match(html, pattern);
  const data = extractIndex();
  // Keep one row per location rather than an unreadable one-line blob.
  const rows = (arr) => arr.map((v) => "        " + JSON.stringify(v)).join(",\n");
  const content = (
    '\n      {\n      "version":' +
    JSON.stringify(data.version) +
    ',\n      "sites":[\n' +
    rows(data.sites) +
    '\n      ],\n      "walks":[\n' +
    rows(data.walks) +
    '\n      ],\n      "pending":[\n' +
    rows(data.pending) +
    "\n      ]\n      }\n    "
  ).replaceAll("<", "\\u003c");
  const updated = html.replace(pattern, (_, a, b) => a + content + b);
  if (refresh) writeFileSync(path, updated);
  else assert(html === updated, "Rebuild the reader using catalogue.mjs --refresh");
  return data;
}
if (import.meta.main) {
  const { sites, walks, pending } = verifyReader(process.argv[2] === "--refresh");
  console.log(
    sites.length,
    "sites",
    sites.filter((s) => s.five).length,
    "sets",
    sites.filter((s) => s.design).length,
    "separate design studies",
    sites.reduce((n, s) => n + s.views.length, 0),
    "views",
    walks.length,
    "walks",
    pending.length,
    "unplaced",
  );
}
