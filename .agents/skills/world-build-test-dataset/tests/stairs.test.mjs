import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { localFiles } from "../scripts/local-images.mjs";
import { stairReview } from "../scripts/stairs.mjs";

// The catalog has already classified images. Keep its three evidence types
// distinct and exercise the actual file reader for both JSON and source bytes.
const digest = value => Bun.SHA256.hash(value, "hex");
const photo = { grade: "A", kind: "地面实拍", hash: digest("梯口照片") };
const plan = { grade: "B", kind: "图纸", hash: digest("楼翼图纸") };
const sheet = { grade: "S", kind: "实测记录", hash: digest("梯间记录") };
const places = [
  { id: "001", name: "教学楼", photos: [], other: [] },
  { id: "002", name: "东翼", photos: [photo], other: [plan] },
  { id: "003", name: "东梯", photos: [], other: [sheet,
    { ...sheet, hash: digest("待核"), reason: "待核" },
    { ...plan, hash: digest("公告"), kind: "公告" },
  ] },
  { id: "004", name: "相邻教室", photos: [], other: [sheet] },
];
const measured = {
  梯间: "002-A", 层: 1, 部位: "上行平台", 地点: "003", 等级: "S", SHA256: sheet.hash,
  已复核: true, 说明: "平台中心", 坐标: [11, 4, 6], 坐标系: "XY-1",
  控制点: "东翼基点", 标定方法: "全站仪联测", 误差米: 0.02,
};

function fixture(run) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "world-stairs-")));
  try {
    mkdirSync(join(root, "test"));
    const well = {
      编号: "002-A", 名称: "东梯", 地点: "003",
      楼层: [
        { 层: 1, 走廊: [10, 0, 1], 上行口: [9, 0, 2], 下行口: null, 朝向: "左上" },
        { 层: 2, 走廊: [10, 4, 1], 上行口: null, 下行口: [11, 4, 2], 朝向: "右下" },
      ],
      跨层: [{ 从: 1, 至: 2, 平台: [10, 2, 4], 上行: "通过", 下行: "通过", 半层恢复: "通过" }],
    };
    const wing = { 地点: "002", 关联地点: ["004"], 模型层数: 2, 梯间: [well] };
    const data = {
      版本: 1, 单位: "米", 坐标系: "XY-1", 核验方式: "步行往返及半层恢复",
      楼栋: [{ 地点: "001", 楼翼: [wing] }],
      模型来源: ["模型.ts", "复测.ts"].map(路径 => {
        writeFileSync(join(root, 路径), "v1");
        return { 路径, SHA256: digest("v1") };
      }),
    };
    function load(rows = []) {
      writeFileSync(join(root, "test/楼梯复核.json"), JSON.stringify(data));
      writeFileSync(join(root, "test/楼梯实测.json"), JSON.stringify(rows));
      const errors = [];
      const review = stairReview(localFiles(root), places, errors);
      return { ...review, errors, points: review?.buildings[0]?.楼翼[0]?.梯间[0]?.实景 };
    }
    run({ root, data, wing, well, load });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("实测点按所在层的梯口或上行平台求三维偏差，实拍和图纸只给相对位置", () =>
  fixture(({ load }) => {
    const review = load([
      measured,
      { ...measured, 层: 2, 部位: "下行口", 坐标: [11, 4, 2.125], 误差米: 0 },
      { ...measured, 地点: "002", 等级: "A", SHA256: photo.hash, 部位: "上行口" },
      { ...measured, 地点: "002", 等级: "B", SHA256: plan.hash, 部位: "走廊" },
    ]);
    expect(review.errors).toEqual([]);
    expect(review.current).toBeTrue();
    expect(review.totals).toMatchObject({ 模型梯间: 1, 逐层记录: 2, 跨层连接: 1, 双向通过: 1, 实测点: 2 });
    const [landing, down, a, b] = review.points;
    expect(landing).toMatchObject({ 依据: sheet, 坐标: measured.坐标, 误差米: 0.02,
      标定方法: measured.标定方法, 控制点: measured.控制点, 模型偏差米: 3 });
    expect(down).toMatchObject({ 模型偏差米: 0.125, 误差米: 0 });
    expect([a.依据, b.依据]).toEqual([photo, plan]);
    for (const row of [a, b]) {
      for (const key of ["坐标", "标定方法", "控制点", "误差米", "模型偏差米"]) expect(row).not.toHaveProperty(key);
    }
  }));

test("拒绝缺项、错梯间、错层、错部位、错地点、未核图、等级不符和非图纸的定位", () =>
  fixture(({ load }) => {
    const invalid = [null, {}, ...[
      { 梯间: "不存在" }, { 层: 3 }, { 层: "1" }, { 部位: "门厅" }, { 地点: "004" },
      { 地点: "002" }, { 已复核: "是" }, { 说明: " " }, { SHA256: digest("待核") },
      { SHA256: digest("不存在") }, { 等级: "B", SHA256: digest("公告") },
      { 地点: "002", 等级: "S", SHA256: photo.hash },
      { 地点: "002", 等级: "A", SHA256: plan.hash },
    ].map(patch => ({ ...measured, ...patch }))];
    const review = load(invalid);
    expect(review.errors).toHaveLength(invalid.length);
    expect(review.points).toEqual([]);
    expect(review.totals).toMatchObject({ 双向通过: 1, 实测点: 0 });
    expect(load(measured).errors[0]).toContain("数组");
  }));

test("逐项验证实测标定，坏条目不占用有效点位，重复登记不能覆盖首条", () =>
  fixture(({ load }) => {
    const invalid = [
      { 坐标: [1, 2] }, { 坐标: [1, 2, "3"] }, { 坐标: [1, 2, null] }, { 坐标系: "XY-2" },
      { 控制点: " " }, { 标定方法: null }, { 误差米: -0.01 }, { 误差米: "0" }, { 误差米: undefined },
    ].map(patch => ({ ...measured, 说明: "无效", ...patch }));
    const review = load([...invalid, measured, { ...measured, 说明: "重复" }]);
    expect(review.errors).toHaveLength(invalid.length + 1);
    expect(review.totals.实测点).toBe(1);
    expect(review.points.map(p => p.说明)).toEqual(["平台中心"]);
  }));

test("来源内容变化、丢失或缺少摘要时撤回模型通过数和偏差，保留标定实测", () =>
  fixture(({ root, data, load }) => {
    const file = join(root, "复测.ts");
    function stale() {
      const review = load([measured]);
      expect(review.errors).toHaveLength(1);
      expect(review.current).toBeFalse();
      expect(review.totals).toMatchObject({ 跨层连接: 1, 双向通过: 0, 实测点: 1 });
      expect(review.points[0]).toMatchObject({ 坐标: measured.坐标, 模型偏差米: null });
    }
    expect(load([measured]).current).toBeTrue();
    writeFileSync(file, "v2");
    stale();
    unlinkSync(file);
    stale();
    writeFileSync(file, "v1");
    expect(load([measured]).totals.双向通过).toBe(1);
    delete data.模型来源[1].SHA256;
    stale();
    data.模型来源 = [];
    stale();
  }));

test("上行、下行、半层恢复任一失败或未测时保留跨层记录且不计通过", () =>
  fixture(({ well, load }) => {
    const link = well.跨层[0];
    for (const part of ["上行", "下行", "半层恢复"]) {
      for (const status of ["失败", "未测"]) {
        link[part] = status;
        const review = load();
        expect(review.errors).toEqual([]);
        expect(review.totals).toMatchObject({ 跨层连接: 1, 双向通过: 0 });
      }
      link[part] = "通过";
    }
  }));

test("楼层重复、梯口漏接和跨层目标不在楼层表时隔离坏梯间，保留同翼其他梯间", () =>
  fixture(({ wing, well, load }) => {
    for (const breakWell of [
      w => w.楼层[1].层 = 1, w => w.楼层[1].下行口 = null,
      w => w.跨层[0].至 = 3, w => w.跨层 = [],
    ]) {
      const bad = { ...structuredClone(well), 编号: "002-B" };
      breakWell(bad);
      wing.梯间 = [bad, well];
      const review = load([measured]);
      expect(review.errors).toHaveLength(1);
      expect(review.errors[0]).toContain("002-B");
      expect(review.totals).toMatchObject({ 模型梯间: 1, 逐层记录: 2, 双向通过: 1, 实测点: 1 });
    }
  }));

test("同一梯间编号两端的空格不产生额外实测点", () =>
  fixture(({ load }) => {
    const review = load([measured, { ...measured, 梯间: " 002-A " }]);
    expect(review.errors).toHaveLength(1);
    expect(review.totals.实测点).toBe(1);
  }));

test("实测标识中误填对象时报告错误并继续读后续有效记录", () =>
  fixture(({ load }) => {
    const bad = ["梯间", "层", "部位"].map(field => ({ ...measured, [field]: { toString: null } }));
    const review = load([...bad, measured]);
    expect(review.errors).toHaveLength(3);
    expect(review.points).toHaveLength(1);
    expect(review.points[0].依据).toEqual(sheet);
  }));

test("楼层存在仍须对应实际梯口和平台，首层无下行口，顶层无上行口及上方平台", () =>
  fixture(({ load }) => {
    const review = load([
      { ...measured, 部位: "下行口" },
      { ...measured, 层: 2, 部位: "上行口" },
      { ...measured, 层: 2, 地点: "002", 等级: "A", SHA256: photo.hash },
    ]);
    expect(review.errors).toHaveLength(3);
    expect(review.points).toEqual([]);
    expect(review.totals.实测点).toBe(0);
  }));

test("允许梯间只服务楼翼的部分楼层，超过已知模型层数时不能计为通过", () =>
  fixture(({ wing, well, load }) => {
    wing.模型层数 = 3;
    expect(load().totals.双向通过).toBe(1);
    wing.模型层数 = 1;
    const review = load();
    expect(review.errors).toHaveLength(1);
    expect(review.totals).toMatchObject({ 模型梯间: 0, 逐层记录: 0, 跨层连接: 0, 双向通过: 0 });
    wing.模型层数 = 2;
    well.楼层[1].层 = well.跨层[0].至 = 3;
    expect(load().totals.双向通过).toBe(0);
  }));
