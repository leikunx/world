import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { generate } from "../scripts/report.mjs";

const caption = {
  站位: "外廊转角", 朝向: "面向楼梯", 俯仰: "平视", 可见内容: "层号牌", 遮挡: "楼名被挡", 可信度: "楼翼未知",
};
const seed = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");

async function fixture(run) {
  const root = mkdtempSync(join(tmpdir(), "world-pending-"));
  try {
    function put(path, data) {
      const file = join(root, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, data instanceof Uint8Array || typeof data === "string" ? data : JSON.stringify(data));
      return path;
    }
    const 地点 = ["001", "002", "003"].map(编号 => ({ 编号, 目录: 编号 + "-楼" + 编号 }));
    put("test/dataset/索引.json", { 地点 });
    for (const p of 地点) put("test/dataset/" + p.目录 + "/地点.json", { 编号: p.编号 });
    // Vary image size so each frame has distinct bytes, independent of any service assets.
    const files = [];
    for (let n = 1; n <= 6; n++) {
      const bytes = await new Bun.Image(seed).resize(n, 1).png().bytes();
      const 路径 = put("not-code/runtime/梯间 #" + n + "%.png", bytes);
      files[n] = { 路径, SHA256: Bun.SHA256.hash(bytes, "hex") };
    }
    function candidate(n, options) {
      return {
        ...files[n], 编号: "候选" + n, 等级: "A", 影像类型: "地面实拍", 主体可辨: false,
        候选: "楼梯口", 说明: "楼翼未定，只供比对", 出处: "https://example.invalid/video?a=1&b=2",
        授权: "仅供本机核验", 采集日期: "2026-12-26", 视角组: "机位" + n, AI判读: caption, ...options,
      };
    }
    const pending = rows => put("test/待核影像.json", rows);
    await run({ root, put, pending, candidate, files });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function catalog(output) {
  const html = readFileSync(output, "utf8");
  return JSON.parse(html.match(/<script type="application\/json" id="catalog">([\s\S]+?)<\/script>/)[1]);
}

test("五个待核机位与已确认实景共用原图，关联地点、正式视角和辅助类别统计保持独立", () =>
  fixture(async ({ root, put, pending, candidate, files }) => {
    put("test/图像补录.json", [
      { ...files[1], 地点: "001", 编号: "照片", 等级: "A", 影像类型: "地面实拍", 主体可辨: true, 视角组: "入口", AI判读: caption },
      { ...files[6], 地点: "002", 编号: "底图", 等级: "B", 影像类型: "地图", AI判读: caption },
      { 地点: "003", 编号: "视频", 等级: "E", 待采集: true, 出处: candidate(1).出处, 说明: "仍需确认楼翼" },
    ]);
    const { report: before } = await generate(root, { checkOnly: true });
    expect(before.pending).toEqual([]);
    expect(before.totals).toMatchObject({ 地点: 3, 有实景影像: 1, 地图: 1, 错误: 0 });
    pending([1, 2, 3, 4, 5].map(n => candidate(n, {
      关联地点: ["001", "002", "003"], 主体可辨: true, 影像类型: n === 5 ? "航拍" : "地面实拍",
    })));
    const { report } = await generate(root, { checkOnly: true });
    expect(report.totals).toEqual(before.totals);
    expect(report.places).toEqual(before.places);
    expect(report.pending).toHaveLength(1);
    expect(report.places[2].leads.map(i => i.origin)).toEqual([candidate(1).出处]);
    expect(report.pending[0].images.map(i => i.kind)).toEqual(["地面实拍", "地面实拍", "地面实拍", "地面实拍", "航拍"]);
  }));

test("候选组按内容去重并合并有效关联，同机位不同帧可浏览，未关联组独立保留", () =>
  fixture(async ({ root, put, pending, candidate, files }) => {
    const alias = put("not-code/副本.png", readFileSync(join(root, files[1].路径)));
    pending([
      candidate(1, { 关联地点: ["001", "001"] }),
      candidate(1, { 编号: "副本", 路径: alias, 关联地点: ["002"], 视角组: "重命名" }),
      candidate(2, { 视角组: "机位1" }),
      candidate(3, { 候选: "独立候选" }),
    ]);
    const { report } = await generate(root);
    expect(report.errors).toEqual([]);
    expect(report.pending).toHaveLength(2);
    const [linked, loose] = report.pending;
    expect(linked.refs).toEqual(["001", "002"]);
    expect(linked.images.map(i => i.hash)).toEqual([files[1].SHA256, files[2].SHA256]);
    expect(loose).toMatchObject({ name: "独立候选", refs: [] });
    expect(loose.images[0].hash).toBe(files[3].SHA256);
  }));

test("卫星图、地图、公告、图纸、实测、文献、生成图及非 A 级材料不能伪装成待核实拍", () =>
  fixture(async ({ root, pending, candidate }) => {
    const bad = ["卫星图", "地图", "公告", "图纸", "实测记录", "文献", "即梦图板", "模型投影", ""]
      .map(影像类型 => ({ 影像类型 }));
    for (const 等级 of ["S", "B", "C", "D", "E"]) bad.push({ 等级 });
    pending(bad.map((row, n) => candidate(1, { 候选: "错类" + n, 关联地点: ["001"], ...row })));
    const { report } = await generate(root);
    expect(report.pending).toEqual([]);
    expect(report.totals).toMatchObject({ 地点: 3, 有实景影像: 0, 即梦五视图: 0, 错误: bad.length });
    for (const kind of report.otherKinds) expect(report.totals[kind]).toBe(0);
  }));

test("缺原始信息、六项判读不全、视频时刻无效或关联错号时逐行隔离，零秒和可用链接保留", () =>
  fixture(async ({ root, pending, candidate }) => {
    const bad = [
      { 候选: " " }, { 说明: "" }, { 出处: "" }, { 授权: " " }, { 采集日期: null },
      ...Object.keys(caption).map(key => ({ AI判读: { ...caption, [key]: " " } })),
      ...[undefined, -1, "0"].map(视频秒 => ({ 采集方式: "视频帧", 视频秒 })),
      { 关联地点: ["002", "999"] }, { 关联地点: [1] },
    ];
    const good = candidate(2, { 关联地点: ["001"], 采集方式: "视频帧", 视频秒: 0, 说明: "未知楼翼 </script> #2" });
    pending([...bad.map(row => candidate(1, row)), good]);
    const { report, output } = await generate(root);
    expect(report.totals.错误).toBe(bad.length);
    expect(report.totals.有实景影像).toBe(0);
    const data = catalog(output);
    expect(data.pending).toHaveLength(1);
    const [group] = data.pending;
    expect(group.refs).toEqual(["001"]);
    expect(group.images).toHaveLength(1);
    const [image] = group.images;
    expect(image).toMatchObject({ hash: good.SHA256, origin: good.出处, license: good.授权, collected: good.采集日期,
      second: 0, caption, note: good.说明, view: good.视角组 });
    expect(image.src).toStartWith("../not-code/");
    expect(readFileSync(new URL(image.src, pathToFileURL(output)))).toEqual(readFileSync(join(root, good.路径)));
  }));

test("待核图片换源后摘要失效，检查模式返回失败并保留旧报告，重建时仅留下有效图片和关联", () =>
  fixture(async ({ root, put, pending, candidate, files }) => {
    const a = candidate(1, { 关联地点: ["001"] });
    const b = candidate(2, { 关联地点: ["002"] });
    pending([a, b]);
    const { output } = await generate(root);
    const snapshot = readFileSync(output, "utf8");
    expect(catalog(output).pending[0].images).toHaveLength(2);
    put(a.路径, readFileSync(join(root, files[3].路径)));
    const cli = fileURLToPath(new URL("../scripts/report.mjs", import.meta.url));
    const check = Bun.spawnSync([process.execPath, cli, root, "--check"]);
    expect(check.exitCode).toBe(1);
    expect(JSON.parse(check.stdout.toString()).汇总.错误).toBe(1);
    expect(readFileSync(output, "utf8")).toBe(snapshot);
    const { report } = await generate(root);
    expect(report.errors.join(" ")).toContain("摘要");
    const [group] = catalog(output).pending;
    expect(group.refs).toEqual(["002"]);
    expect(group.images.map(i => i.hash)).toEqual([b.SHA256]);
  }));

test("缺图、坏图和远程图片不留空组，同一路径的缓存不能掩盖摘要冲突", () =>
  fixture(async ({ root, put, pending, candidate }) => {
    const good = candidate(1, { 关联地点: ["001"] });
    const bad = [
      { 路径: "缺失.png" }, { 路径: put("损坏.png", "broken image") },
      { 路径: "https://example.invalid/frame.png" }, { SHA256: "0".repeat(64) },
    ];
    pending([good, ...bad.map((row, n) => candidate(1, { 候选: "失效" + n, 关联地点: ["003"], ...row }))]);
    const { report } = await generate(root);
    expect(report.totals.错误).toBe(bad.length);
    expect(report.pending).toHaveLength(1);
    expect(report.pending[0].refs).toEqual(["001"]);
    expect(report.pending[0].images[0].hash).toBe(good.SHA256);
  }));

test("待核文件不是数组或 JSON 已损坏时报告错误，正式索引仍可离线查阅", () =>
  fixture(async ({ root, pending, candidate }) => {
    for (const bad of [candidate(1), null, "["]) {
      pending(bad);
      const { output } = await generate(root);
      const data = catalog(output);
      expect(data.totals).toMatchObject({ 地点: 3, 有实景影像: 0, 错误: 1 });
      expect(data.pending).toEqual([]);
      expect(data.errors[0]).toContain("待核影像");
    }
  }));

test("关联地点可省略或留空数组，误填为单值或对象时不得悄悄丢失链接", () =>
  fixture(async ({ root, pending, candidate }) => {
    const invalid = ["001", 1, null, { 编号: "001" }];
    pending([
      ...invalid.map((关联地点, n) => candidate(1, { 候选: "错误关联" + n, 关联地点 })),
      candidate(2, { 候选: "未指定" }),
      candidate(3, { 候选: "无关联", 关联地点: [] }),
    ]);
    const { report } = await generate(root);
    expect(report.totals.错误).toBe(invalid.length);
    expect(report.pending.map(g => g.name)).toEqual(["未指定", "无关联"]);
  }));
