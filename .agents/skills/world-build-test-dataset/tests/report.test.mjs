import { expect, test } from "bun:test";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { preflightPhotos } from "../scripts/preflight-photos.mjs";
import { generate } from "../scripts/report.mjs";

const angles = ["正面", "背面", "左侧", "右侧", "俯视"];
const caption = { 站位: "门口", 朝向: "从广场看入口", 俯仰: "平视", 可见内容: "两级台阶", 遮挡: "无", 可信度: "高" };

const digest = n => Bun.SHA256.hash(png(n), "hex");
const candidate = (photo, n, fields = {}) => ({ 地点: "001", ...photo(n), SHA256: digest(n),
  出处: "https://private.invalid/photo", 授权: "限本机", 采集日期: "2026-12-26", ...fields });
const preflight = (root, manifest) => Bun.spawnSync([process.execPath,
  fileURLToPath(new URL("../scripts/preflight-photos.mjs", import.meta.url)), root, join(root, manifest)]);

// Tiny synthetic RGB images keep the test independent of any actual service or network.
function png(color) {
  const int = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
  const chunk = (tag, body) => {
    const data = Buffer.concat([Buffer.from(tag), body]);
    return Buffer.concat([int(body.length), data, int(crc32(data))]);
  };
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", Buffer.from("00000001000000010802000000", "hex")),
    chunk("IDAT", deflateSync(Buffer.from([0, color, 97, 185]))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function fixture(run) {
  const temp = realpathSync(mkdtempSync(join(tmpdir(), "world-report-")));
  try {
    const root = join(temp, "world-test");
    mkdirSync(root);
    function put(path, data) {
      const file = join(root, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.isBuffer(data) || typeof data === "string" ? data : JSON.stringify(data));
      return path;
    }
    function image(n, name = `图 ${n} #%.png`) {
      return put("not-code/resources/" + name, png(n));
    }
    function photo(n, options) {
      return { 编号: "实" + n, 等级: "A", 路径: image(n), 影像类型: "地面实拍", 主体可辨: true,
        视角组: "角度" + n, AI判读: caption, ...options };
    }
    function board(n, options) {
      return { 编号: "设" + n, 等级: "D", 路径: image(n), 影像类型: "即梦图板",
        工具: "即梦 Seedream 5.5", 方向: angles, ...options };
    }
    const entries = [];
    function place(id, sources, name = "地点" + id) {
      const folder = id + "-" + name;
      const path = "test/dataset/" + folder;
      put(path + "/地点.json", { 编号: id, 名称: name, 类型: "校门" });
      put(path + "/01-真实资料/资料来源.json", sources);
      entries.push({ 编号: id, 目录: folder });
      put("test/dataset/索引.json", { 地点: entries });
      return path;
    }
    await run({ root, put, image, photo, board, place, entries });
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

test("只计正式地点，实拍、航拍、可定位的视频帧按内容及视角组去重，辅助图片各自统计", () =>
  fixture(async ({ root, put, image, photo, board, place }) => {
    place("001", [
      photo(1), photo(2), photo(3), photo(4, { 采集方式: "视频帧", 视频秒: 0 }),
      photo(5, { 影像类型: "航拍" }), photo(6, { 视角组: "角度5" }),
      photo(7, { 路径: image(1, "内容相同.png") }), board(8),
    ]);
    place("002", ["卫星图", "地图", "公告", "图纸", "实测记录", "文献"].map((kind, i) =>
      photo(i + 20, { 等级: i ? "B" : "A", 影像类型: kind })));
    place("003", [
      photo(30, { 主体可辨: false }), photo(31, { 影像类型: undefined }),
      photo(32, { 采集方式: "视频帧" }), photo(33, { 路径: "https://example.invalid/photo.jpg" }),
      { 编号: "待补", 等级: "E", 待采集: true, 出处: "校报", 说明: "待联系补图" },
      { 编号: "网页", 等级: "A", 路径: put("资料.json", {}), 链接: "https://example.invalid" },
    ]);
    place("004", [photo(40, { AI判读: undefined, 视角组: undefined })]);
    put("test/dataset/候选地点.json", [{ 编号: "005" }]);
    put("test/dataset/日常场景.json", [{ 编号: "S01" }]);
    put("test/dataset/路线.json", [{ 编号: "R01" }]);
    put("test/dataset/006-未登记/地点.json", { 编号: "006" });
    const { report: r } = await generate(root, { checkOnly: true });
    expect(existsSync(join(root, "test/dataset-status.html"))).toBe(false);
    expect(r.totals).toMatchObject({ 地点: 4, 有实景影像: 2, 无实景影像: 2,
      五个以上实景视角: 1, 即梦五视图: 1, 待判读地点: 2, 错误: 0 });
    for (const name of r.otherKinds) expect(r.totals[name]).toBe(1);
    expect(r.unlisted).toEqual(["006-未登记"]);
    const [p, aux, unconfirmed, missing] = r.places;
    expect(p.views).toBe(5);
    expect(p.photos).toHaveLength(5);
    expect(p.unselected).toBe(1);
    expect(p.photos[0].caption).toEqual(caption);
    expect(p.photos[3].second).toBe(0);
    expect(p.duplicates).toBe(1);
    expect(aux.photos).toHaveLength(0);
    expect(unconfirmed.leads.map(x => x.origin)).toEqual(["https://example.invalid/photo.jpg", "校报", "https://example.invalid"]);
    expect(unconfirmed.other).toHaveLength(3);
    expect(missing.views).toBe(0);
  }));

test("增量预检沿用正式十张选片，列出跨地点引用和原有问题，不写入服务", () =>
  fixture(async ({ root, put, photo, board, place }) => {
    const existing = angles.flatMap((方位, n) => [n + 1, n + 11].map(i =>
      candidate(photo, i, { 方位 })));
    const supplemental = existing.splice(3, 1);
    const registered = put("test/图像补录.json", supplemental);
    put("test/dataset-status.html", "已有报告");
    place("001", [
      ...existing, board(20), { ...photo(21), 路径: "not-code/missing.png" },
    ]);
    place("002", [board(30)]);
    const references = put("test/实景验收.json", { 版本: 1, 地点: [
      { 编号: "001", 基准: { 正面: { 实拍: digest(1) }, 左侧: { 实拍: digest(240) } },
        图板: [{ 版本: "一版", SHA256: digest(20), 推理实拍: [digest(1)], 逐向: { 正面: { 实拍: digest(1) } } }],
        局部量测: [{ 方向: "正面", 方式: "计数", 特征: "大门", 说明: "现场可辨", 实拍: { SHA256: digest(1) } }] },
      { 编号: "002", 图板: [{ 版本: "一版", SHA256: digest(30), 局部核对: [{ 地点: "001", 实拍: digest(1),
        方向: "正面", 范围: [0, 0, 1, 1], 实景: "两级", 图板: "一级", 关键错误: true }] }] },
    ] });
    const rawAcceptance = readFileSync(join(root, references), "utf8");
    const rows = [candidate(photo, 31, { 方位: "正面", 视角组: "角度1", 取景: "主体" })];
    const result = await preflightPhotos(root, rows);
    expect(result.已试算).toBe(true);
    expect(result.地点).toEqual([{
      地点: "001", 实景: { 原有: 10, 试算: 10, 增加: [digest(31)], 移除: [digest(1)] },
      辅助影像: { 原有: 0, 试算: 0, 增加: [], 移除: [] }, 独立视角: [10, 10], 已知方位: [5, 5],
    }]);
    expect(result.原有问题.资料).toContainEqual({ 地点: "001", 问题: "not-code/missing.png · 图片缺失或不可读" });
    expect(result.原有问题.验收引用.map(row => row.引用)).toEqual(["基准/左侧/实拍"]);
    expect(result.新增问题.验收引用.map(row => [row.地点, row.引用, row.目标地点])).toEqual([
      ["001", "基准/正面/实拍", "001"], ["001", "图板[1]/逐向/正面/实拍", "001"],
      ["001", "局部量测[1]/实拍", "001"], ["002", "图板[1]/局部核对[1]/实拍", "001"],
    ]);
    expect(result.新增问题.验收引用.every(row => row.问题 === "原图未入选")).toBe(true);
    expect(result.新增问题.资料).toHaveLength(1);
    expect(result.新增问题.资料[0].地点).toBe("002");
    expect(JSON.stringify(result)).not.toContain("private.invalid");
    expect(preflight(root, put("candidate.json", rows)).exitCode).toBe(1);
    expect(readFileSync(join(root, references), "utf8")).toBe(rawAcceptance);
    expect(readFileSync(join(root, registered), "utf8")).toBe(JSON.stringify(supplemental));
    expect(readFileSync(join(root, "test/dataset-status.html"), "utf8")).toBe("已有报告");
    put(registered, [...supplemental, ...rows]);
    const { report } = await generate(root, { checkOnly: true });
    expect(report.places[0].photos.map(image => image.hash)).toContain(digest(31));
    expect(report.places[0].photos.map(image => image.hash)).not.toContain(digest(1));
    expect(report.places[0].photos).toHaveLength(10);
  }));

test("增量预检验证候选的来源、路径、解码和摘要，合法文献单列且原有问题不改变退出状态", () =>
  fixture(async ({ root, put, photo, place }) => {
    place("001", [{ ...photo(55), 路径: "not-code/missing.png" }]);
    const valid = candidate(photo, 56, { 影像类型: "文献", 等级: "B" });
    const badImage = put("not-code/invalid.png", "损坏");
    const mislabeled = put("not-code/wrong.jpg", png(57));
    const outside = join(dirname(root), "outside.png");
    writeFileSync(outside, png(57));
    symlinkSync(outside, join(root, "escape.png"));
    const invalid = [null, { ...valid, 地点: "999" }, { ...valid, 授权: "" },
      { ...valid, 路径: "https://example.invalid/source.png" }, { ...valid, 路径: "../outside.png" },
      { ...valid, 路径: "escape.png" }, { ...valid, 路径: badImage }, { ...valid, 路径: mislabeled },
      { ...valid, SHA256: digest(57) }, { ...valid, SHA256: null, 摘要: digest(56) + " " },
      { ...valid, 影像类型: "地面实拍", 等级: "B" }, { ...valid, 采集方式: "视频帧", 视频秒: -1 }];
    const failed = preflight(root, put("invalid.json", [...invalid, valid]));
    expect(failed.exitCode).toBe(2);
    const result = JSON.parse(failed.stdout.toString());
    expect(result.候选问题).toHaveLength(invalid.length);
    expect(result.候选问题.map(row => row.问题)).toContain("图片摘要不符");
    expect(result.候选问题.map(row => row.问题)).toContain("图片损坏或不能解码");
    expect(result.候选问题.map(row => row.问题)).toContain("图片内容与扩展名不符");
    expect(result.候选问题.map(row => row.问题)).toContain("路径越界");
    expect(result.已试算).toBe(false);
    expect(result.地点).toEqual([]);
    expect(preflight(root, put("malformed.json", "{")).exitCode).toBe(2);
    expect(preflight(root, put("object.json", { 行: [] })).exitCode).toBe(2);
    const accepted = preflight(root, put("valid.json", [valid]));
    expect(accepted.exitCode).toBe(0);
    const report = JSON.parse(accepted.stdout.toString());
    expect(report.原有问题.资料).toHaveLength(1);
    expect(report.地点[0].辅助影像.增加).toEqual([digest(56)]);
    expect(report.地点[0].实景.试算).toBe(0);
  }));

test("合并补录和原清单后每处最多十张，各方位先各取一张，统计只计精选机位", () =>
  fixture(async ({ root, put, photo, board, place }) => {
    const selected = angles.flatMap((方位, n) => [
      photo(101 + n, { 方位 }), photo(111 + n, { 方位 }), photo(121 + n, { 方位 }),
    ]);
    place("001", [
      ...selected, photo(150, { 方位: "右侧面", 视角组: "角度111" }), board(151),
      photo(152, { 影像类型: "卫星图" }), photo(153, { 主体可辨: false }),
      { 编号: "来源", 等级: "E", 待采集: true, 出处: "旧照出处" },
    ]);
    put("test/图像补录.json", [
      ...Array.from({ length: 13 }, (_, n) => ({ 地点: "001", ...photo(161 + n, {
        方位: "正面", 取景: "局部", 出处: n === 12 ? "旧照出处" : "近景",
      }) })),
      { 地点: "001", ...photo(180, { 方位: "俯视图", 取景: "主体", 视角组: "角度105" }) },
    ]);
    place("002", [photo(101, { 方位: "西岸" }), photo(190, { 方位: "东岸" })]);
    const { report: r, output } = await generate(root);
    const [one, two] = r.places;
    const saved = JSON.parse(readFileSync(output, "utf8").match(/id="catalog">([\s\S]+?)<\/script>/)[1]);
    expect(r.photoLimit).toBe(10);
    expect(one.photos).toHaveLength(10);
    expect(one.bearings).toBe(5);
    expect(one.views).toBe(10);
    expect(new Set(one.photos.slice(0, 5).map(i => i.direction))).toEqual(new Set(angles));
    for (const side of angles) expect(one.photos.filter(i => i.direction === side)).toHaveLength(2);
    expect(one.photos[0].title).toBe("实180");
    expect(one.photos.some(i => i.title === "实105")).toBe(false);
    expect(one.leads).toHaveLength(0);
    expect(one.boards).toHaveLength(1);
    expect(one.other).toHaveLength(2);
    expect(two.photos).toHaveLength(2);
    expect(r.totals).toMatchObject({ 地点: 2, 实景原图: 11, 地点独立视角合计: 12, 卫星图: 1,
      五个以上实景视角: 1, 即梦五视图: 1, 错误: 0 });
    expect(saved.places[0].photos).toHaveLength(10);
    expect(saved.totals).toEqual(r.totals);
    expect((await generate(root, { checkOnly: true })).report.places).toEqual(r.places);
  }));

test("方位稀缺时宁缺毋滥，各处同一机位只选一次，未核方位不挤占已知方位", () =>
  fixture(async ({ root, photo, place }) => {
    place("001", [
      ...Array.from({ length: 17 }, (_, n) => photo(n + 1, { 方位: "东岸" })),
      photo(21, { 方位: "西岸" }), photo(22, { 方位: "东岸", 视角组: "角度1" }),
      photo(23, { 方位: "未知" }), photo(24, { 方位: "待核" }),
    ]);
    place("002", [photo(25, { 方位: "正面" }), photo(26, { 方位: "右前", 视角组: "角度25" })]);
    place("003", Array.from({ length: 12 }, (_, n) => photo(40 + n)));
    place("004", Array.from({ length: 12 }, (_, n) => photo(60 + n, { 方位: "站位" + n })));
    const { report } = await generate(root);
    const [lake, gate, old, many] = report.places;
    expect(lake.photos.map(i => i.direction)).toEqual(["东岸", "西岸", "东岸", ""]);
    expect(lake.bearings).toBe(2);
    expect(lake.gaps.join(" ")).toContain("拍摄方位待核");
    expect(gate.photos).toHaveLength(1);
    expect(gate.views).toBe(1);
    expect(old.photos).toHaveLength(10);
    expect(old.bearings).toBe(0);
    expect(old.gaps.join(" ")).toContain("已有 10 个独立机位，已知方位 0 个");
    expect(many.bearings).toBe(10);
    expect(many.photos).toHaveLength(10);
    expect(report.totals).toMatchObject({ 五个以上实景视角: 2, 五个以上已知方位: 1 });
  }));

test("同向远近机位分开计视角，已知方位合并别名，辅助图片不补方位", () =>
  fixture(async ({ root, photo, place }) => {
    const sides = ["正面", "正面图", "左侧", "右侧", "背面"];
    place("001", [...sides.map((方位, i) => photo(i + 1, { 方位 })),
      photo(6, { 影像类型: "卫星图", 方位: "俯视" })]);
    const { report } = await generate(root);
    expect(report.places[0]).toMatchObject({ views: 5, bearings: 4 });
    expect(report.totals).toMatchObject({ 五个以上实景视角: 1, 五个以上已知方位: 0 });
    expect(report.places[0].gaps.join(" ")).toContain("已知方位 4 个");
  }));

test("已保存的转载出处只关联同一地点，发布日期与活动日期独立保留", () =>
  fixture(async ({ root, photo, place }) => {
    const source = { 编号: "历史线索", 等级: "E", 待采集: true, 出处: "校方资料" };
    place("001", [source, photo(1, { 出处: "原始图集", 其他出处: [{ 题名: "学校介绍", 出处: "校方资料" }],
      发布日期: "2024-11-11", 活动日期: "2024-11-10" })]);
    place("002", [source]);
    const { report } = await generate(root);
    expect(report.places[0].leads).toHaveLength(0);
    expect(report.places[0].photos[0]).toMatchObject({
      aliases: [{ title: "学校介绍", origin: "校方资料" }], published: "2024-11-11", eventDate: "2024-11-10",
    });
    expect(report.places[1].leads).toHaveLength(1);
  }));

test("单张图板或同版本分图才可覆盖五向，三视图、提示词和未核的旧图板均不补方向", () =>
  fixture(async ({ root, put, image, board, place }) => {
    place("001", [board(1)]);
    place("002", angles.map((方位, n) => board(n + 2, { 方向: [方位], 图组: "组甲" })));
    place("003", [board(7, { 方向: angles.slice(0,3), 图组: "旧" }),
      board(8, { 方向: angles.slice(3), 图组: "新" }), board(9, { 工具: "Seedream 5.51" })]);
    place("004", []);
    put("test/图像补录.json", [{ 地点: "001", ...board(1, { 方向: [] }) }]);
    put("not-code/resources/现状/即梦五视图/图板索引.json", {
      工具: "即梦 AI · Seedream 5.5", 图板: [
        { 编号: "004", 本机原图: image(10), 图格复核: "只见正面，其余方向缺失", 状态: "已核图", 提示词: "三视图" },
      ],
    });
    const { report: r } = await generate(root);
    expect(r.totals).toMatchObject({ 即梦五视图: 2, 仅即梦三视图: 1, 有实景影像: 0 });
    expect(r.places.map(p => p.five)).toEqual([true, true, false, false]);
    expect(r.places[3].boards[0].angles).toEqual([]);
    expect(r.places[2].boards).toHaveLength(2);
  }));

test("封存基准可只读补图，原始图、模型和补录摘要分开，点击俯视能对齐", () =>
  fixture(async ({ root, put, image, photo, place }) => {
    const path = place("001", [{ 编号: "模", 等级: "C", 路径: "本体.blend" }]);
    const file = image(2);
    put(path + "/02-标准视图/05-俯视图/特征描述.json", { 观察点: ["屋顶"], 参考图: [{ 来源: "模", 路径: file }] });
    const index = join(root, "test/dataset/索引.json");
    const original = readFileSync(index);
    const first = await generate(root);
    expect(first.report.places[0].models[0].direction).toBe("俯视");
    expect(first.report.totals.有实景影像).toBe(0);
    put("test/图像补录.json", [
      { 地点: "001", ...photo(1, { 方位: "俯视", 影像类型: "航拍", SHA256: Bun.SHA256.hash(png(1), "hex") }) },
      { 地点: "001", ...photo(2) },
    ]);
    const second = await generate(root);
    expect(first.output).toBe(second.output);
    expect(second.report.places[0].photos).toHaveLength(1);
    expect(second.report.places[0].errors[0]).toContain("模型");
    expect(readFileSync(index)).toEqual(original);
    expect(readdirSync(join(root, "test")).sort()).toEqual(["dataset","dataset-status.html","图像补录.json"]);
  }));

test("隔离缺失、伪图、摘要不符、路径越界、重复地点和错配补录，仍能看剩余资料", () =>
  fixture(async ({ root, put, photo, place, entries }) => {
    const outside = put("../外部.png", png(10));
    symlinkSync(join(root, outside), join(root, "越界.png"));
    place("001", [
      photo(1, { 路径: "缺图.png" }), photo(2, { 路径: put("伪图.png", "not an image") }),
      photo(3, { SHA256: "0".repeat(64) }), photo(4, { 路径: outside }),
      photo(5, { 路径: "越界.png" }), photo(6, { 路径: "C:\\absolute.png" }),
      photo(7, { 路径: put("损坏.png", png(7).subarray(0, 39)) }), photo(8),
    ]);
    put("test/dataset/索引.json", { 地点: [...entries, ...entries, { 编号: "002", 目录: "002-缺失" }] });
    put("test/图像补录.json", [{ 地点: "999", ...photo(11) }]);
    const { report: r, output } = await generate(root);
    expect(r.totals).toMatchObject({ 地点: 2, 有实景影像: 1 });
    expect(r.errors).toHaveLength(2);
    expect(r.places[0].errors).toHaveLength(7);
    expect(r.places[0].views).toBe(1);
    expect(r.places[1].errors.length).toBeGreaterThan(0);
    expect(existsSync(output)).toBe(true);
  }));

test("服务换名后可离线读相对路径，特殊字符和不可信说明不能干扰内嵌数据", () =>
  fixture(async ({ root, put, photo, place }) => {
    put("package.json", {});
    const empty = await generate(root);
    expect(empty.report.indexed).toBe(false);
    expect(empty.report.totals.地点).toBe(0);
    const note = "</script><img src=x onerror=alert(1)>$&";
    place("001", [photo(1, { 说明: note })]);
    const { output } = await generate(root);
    expect(output).toBe(join(root, "test/dataset-status.html"));
    const html = readFileSync(output, "utf8");
    expect(html).not.toContain(note);
    expect(html).not.toContain(root);
    const data = JSON.parse(html.match(/<script type="application\/json" id="catalog">([\s\S]+?)<\/script>/)[1]);
    const image = data.places[0].photos[0];
    expect(image.note).toBe(note);
    expect(image.src).toContain("%23%25");
    expect(existsSync(join(dirname(output), decodeURIComponent(image.src)))).toBe(true);
    expect(data.service).toBe("world-test");
  }));

test("旧图志只读 JSON 登记，图板按唯一地点和已核方向关联，出处保留视频时刻", () =>
  fixture(async ({ root, put, image, place }) => {
    const dir = place("001", [], "东门");
    place("002", [], "钟楼");
    place("003", [], "钟楼");
    put(dir + "/01-真实资料/现状出处.json", {
      清单: "not-code/resources/原片.json", 来源编号: ["视频01"], 取证说明: "第 17 秒",
    });
    put("not-code/resources/原片.json", { 来源: [{ 编号: "视频01", 题名: "校园录像", 等级: "A" }] });
    const first = image(60, "补录/即梦五视图/1.png");
    const plates = { sites: [{ id: "001", design: { file: first.slice("not-code/".length), n: 3 } }] };
    put("not-code/校园图志.html", `<script type="application/json" id="plates">${JSON.stringify(plates)}</script>`);
    put("not-code/resources/补录/即梦五视图/index.json", {
      model: "Seedream 5.5", images: [{ id: "gate", file: "1.png", prompt: "五视图" }],
    });
    const folder = "not-code/建模/即梦原图";
    const hash = Bun.SHA256.hash(png(61), "hex");
    put(folder + "/照片.png", png(61));
    put(folder + "/index.json", { model: "Seedream 5.5", images: [
      { id: "G", file: "照片.png", sha256: hash, place: "东门" },
      { id: "T", file: "未定位.png", place: "钟楼" },
    ] });
    put(folder + "/方位图板/views.json", { G: { source: hash, panels: angles.map(d => ({ label: d + "图" })) } });
    const { report: r } = await generate(root);
    expect(r.places[0].sourceHint).toBe("第 17 秒");
    expect(r.places[0].leads[0].title).toBe("校园录像");
    expect(r.totals).toMatchObject({ 地点: 3, 有实景影像: 0, 即梦五视图: 1, 错误: 0 });
    expect(r.places[0].boards.map(b => b.angles.length)).toEqual([5, 3]);
    expect(r.unassigned).toEqual(["T · 钟楼"]);
  }));

test("其他服务无需附加项，旧图板的多级相对路径可离线解析并保留使用说明", () =>
  fixture(async ({ root, put, image, place }) => {
    place("001", [], "东门");
    const usage = "保留原始标识，仅供参考与复核";
    const file = image(12, "原图/图组 1/门楼 #?%.png");
    put("not-code/建模/即梦原图/index.json", {
      model: "Seedream 5.5", usage, images: [
        { id: "G", file: "../../resources/原图/图组 1/门楼 #?%.png", place: "东门", 方向: angles },
      ],
    });
    const { report, output } = await generate(root);
    expect(report.totals).toMatchObject({ 地点: 1, 即梦五视图: 1, 有实景影像: 0, 错误: 0 });
    expect(report.stairs).toBeUndefined();
    expect(report.pending).toEqual([]);
    const board = report.places[0].boards[0];
    expect(board.review).toContain(usage);
    expect(board.license).toBe("");
    expect(join(dirname(output), decodeURIComponent(board.src))).toBe(join(root, file));
  }));

test("旧图板的绝对 file 不可误关联索引旁的同名图片", () =>
  fixture(async ({ root, put, place }) => {
    place("001", []);
    const dir = "not-code/建模/即梦原图/";
    put(dir + "同名图.png", png(13));
    put(dir + "index.json", { model: "Seedream 5.5", images: [
      { file: "/同名图.png", place: "001", 方向: angles },
    ] });
    const { report } = await generate(root);
    expect(report.totals).toMatchObject({ 地点: 1, 即梦五视图: 0, 错误: 1 });
    expect(report.places[0].boards).toHaveLength(0);
  }));

test("文件缺失与已有无效索引分开报告", () =>
  fixture(async ({ root, put }) => {
    put("package.json", {});
    expect((await generate(root, { checkOnly: true })).report.totals.错误).toBe(0);
    for (const value of [null, false, 0, ""]) {
      put("test/dataset/索引.json", JSON.stringify(value));
      const { report } = await generate(root, { checkOnly: true });
      expect(report.indexed).toBe(false);
      expect(report.totals.错误).toBe(1);
    }
  }));

test("同一航拍按地点独立标出主体，关注区域不增加相片或视角", () =>
  fixture(async ({ root, photo, place }) => {
    place("001", [photo(61, { 方位: "正上方", 关注区域: [0, 0, 1, 1], 选片说明: "看屋面" })]);
    place("002", [photo(61, { 方位: "东岸", 地点复核: "名称待核" })]);
    place("003", [photo(62, { 关注区域: [0, 1, 1, 1] }), photo(63, { 关注区域: [-1, 0, 1, 1] }),
      photo(64, { 关注区域: [0, 0, 1, 0] }), photo(65, { 关注区域: [0, 0, 1, 0.5] })]);
    const { report } = await generate(root);
    const [a, b, c] = report.places;
    expect(a.photos[0].region).toEqual([0, 0, 1, 1]);
    expect(a.selection).toBe("看屋面");
    expect(a.views).toBe(1);
    expect(b.photos[0].region).toBeUndefined();
    expect(b.notices).toEqual(["名称待核"]);
    expect(b.photos[0].hash).toBe(a.photos[0].hash);
    expect(c.errors).toHaveLength(4);
    expect(c.photos.every(i => !i.region)).toBe(true);
    expect(report.totals.实景原图).toBe(5);
    expect(report.totals.地点独立视角合计).toBe(6);
  }));

test("归档原件仍能核销同地点的待存来源，不混入画廊，不用弱关联核销", () =>
  fixture(async ({ root, photo, place, put }) => {
    const lead = 出处 => ({ 编号: 出处, 等级: "E", 待采集: true, 出处 });
    place("001", [lead("校刊"), lead("待核"), lead("转载页")]);
    place("002", [lead("校刊")]);
    const entry = n => ({ ...photo(n), SHA256: Bun.SHA256.hash(png(n), "hex"),
      地点: "001", 授权: "仅供核对", 归档原因: "另有更清楚的原件" });
    const path = "not-code/runtime/实景证据/存档.json";
    put(path, [{ ...entry(71), 出处: "校刊", 其他出处: [{ 出处: "转载页" }] },
      { ...entry(72), 出处: "待核", 主体可辨: false }]);
    const { report, output } = await generate(root);
    expect(report.totals).toMatchObject({ 实景原图: 0, 地点独立视角合计: 0, 无实景影像: 2, 错误: 0 });
    expect(report.places[0].leads.map(x => x.origin)).toEqual(["待核"]);
    expect(report.places[1].leads.map(x => x.origin)).toEqual(["校刊"]);
    expect(report.places[0].other).toHaveLength(0);
    expect(readFileSync(output,"utf8")).not.toContain(entry(71).SHA256);
    put(path, [{ ...entry(71), 出处: "校刊", SHA256: "0".repeat(64) }, { ...entry(73), 地点: "099", 出处: "校刊" }]);
    const bad = await generate(root, { checkOnly: true });
    expect(bad.report.totals.错误).toBe(2);
    expect(bad.report.places[0].leads).toHaveLength(3);
  }));

test("按已复核的原件和归属展示图板，重复补录不再提示待核，局部五向单列", () =>
  fixture(async ({ root, put, photo, board, place }) => {
    place("001", [photo(1, { 影像类型:undefined }), board(2, { 方向:angles.slice(0,3) })]);
    const path = "not-code/建模/即梦原图";
    const file = "局部.png";
    put(path + "/" + file, png(5));
    const sha256 = Bun.SHA256.hash(png(5), "hex");
    put(path + "/index.json", {model:"Seedream 5.5",images:[{id:"M",file,sha256,place:"分翼旧称"}]});
    put("test/图像补录.json", [
      {地点:"001",...photo(1)},
      {地点:"001",...board(5,{路径:path+"/"+file,范围:"局部",归属依据:"分翼明确",复核:"仅门廊",SHA256:sha256})},
    ]);
    const { report:r } = await generate(root);
    expect(r.unassigned).toEqual([]);
    expect(r.places[0].partial).toBe(true);
    expect(r.totals).toMatchObject({即梦原图:2,整体五视图:0,仅局部五视图:1});
    expect(r.places[0].boards[0].attribution).toBe("分翼明确");
    expect(r.places[0].unread).toBe(0);
    expect(r.places[0].gaps.join()).not.toContain("类型与等级");
    put(path + "/index.json", {model:"Seedream 5.5",images:[{id:"M",file,sha256:"0".repeat(64),place:"分翼旧称"}]});
    expect((await generate(root)).report.errors.join()).toContain("冲突");
  }));

test("D 级标注地图只作辅助，方向与范围不跨局部和整体合并", () =>
  fixture(async ({ root, photo, board, place }) => {
    place("001", [photo(1,{等级:"D",影像类型:"地图"}),photo(2,{等级:"D"}),
      board(3,{图组:"同批",方向:angles.slice(0,3)}),board(4,{图组:"同批",方向:angles.slice(3),范围:"局部"})]);
    expect((await generate(root)).report.totals).toMatchObject({地图:1,有实景影像:0,即梦五视图:0});
  }));

test("模型垂直俯视对齐俯视，地理方向不能擅自当作正面，显式方位优先", () =>
  fixture(async ({ root, put, image, place }) => {
    const path = place("001", [{编号:"模型",等级:"C"}]);
    for (const [i, name] of ["垂直俯视", "西南斜视", "东向西", "南向北", "局部"].entries()) {
      const ref = {来源:"模型",路径:image(i),方位:i===3 ? "背面" : undefined};
      put(path + "/02-标准视图/0" + (i+1) + "-" + name + "/特征描述.json", {参考图:[ref]});
    }
    const {report} = await generate(root);
    expect(report.places[0].models.map(i=>i.direction)).toEqual(["俯视","西南斜视","东向西","背面",""]);
    expect(report.totals).toMatchObject({有模型投影:1,模型投影:5,有实景影像:0});
  }));
