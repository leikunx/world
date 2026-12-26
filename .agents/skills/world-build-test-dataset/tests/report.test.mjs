import { expect, test } from "bun:test";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { crc32, deflateSync } from "node:zlib";
import { generate } from "../scripts/report.mjs";

const angles = ["正面", "背面", "左侧", "右侧", "俯视"];
const caption = { 站位: "门口", 朝向: "从广场看入口", 俯仰: "平视", 可见内容: "两级台阶", 遮挡: "无", 可信度: "高" };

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
    expect(p.photos).toHaveLength(6);
    expect(p.photos[0].caption).toEqual(caption);
    expect(p.photos[3].second).toBe(0);
    expect(p.duplicates).toBe(1);
    expect(aux.photos).toHaveLength(0);
    expect(unconfirmed.leads.map(x => x.origin)).toEqual(["https://example.invalid/photo.jpg", "校报", "https://example.invalid"]);
    expect(unconfirmed.other).toHaveLength(3);
    expect(missing.views).toBe(0);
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
