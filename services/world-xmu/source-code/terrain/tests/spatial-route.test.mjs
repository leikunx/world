import { existsSync } from "node:fs";
import { compile } from "../spatial/schema-check.mjs";
import { expect, test } from "bun:test";
import { validate } from "../spatial/validate.mjs";
import example from "./fixtures/spatial-route.json";
import evidence from "../../../data/survey/spatial/haiyun-track.json";
import field from "../../../not-code/思明坡梯实景/海韵来源.json";
import buildings from "../../../not-code/思明坡梯实景/海韵楼号来源.json";

test("海韵影像逐项匹配原页、发布日期和实际出帧，定位秒不能替代画面秒", () => {
  const clips = evidence.sources.filter((s) => s.kind === "observation");
  expect(new Set(clips.map((s) => s.path)).size).toBe(3);
  const seen = new Set();
  const indexes = [...field.来源, ...buildings.来源];
  for (const video of clips) {
    const rows = indexes.filter((row) => row.编号 === video.id.split("-")[0].toUpperCase());
    expect(rows.length).toBeGreaterThan(0);
    const frames = new Set();
    for (const row of rows) {
      expect(row.原页).toBe(video.path);
      expect(video.version).toContain(row.发布日期);
      for (const point of row.时点) {
        if (Number.isFinite(point.画面秒)) frames.add(point.画面秒.toFixed(3));
      }
    }
    const cited = video.locator.match(/\d+\.\d+/g) ?? [];
    expect(cited.length).toBeGreaterThan(0);
    for (const t of cited) {
      const frame = video.path + " @ " + t;
      expect(frames.has(t), frame).toBe(true);
      expect(seen.has(frame), frame).toBe(false);
      seen.add(frame);
    }
  }
  expect(field.路线.起点).toBe(evidence.requirement.fromPlace);
  expect(field.路线.终点).toBe(evidence.requirement.toPlace);
  expect(field.路线.现场总级数).toBeNull();
  expect(field.路线.坡脚相对平台高差米).toBeNull();
});

test("考据索引的切镜两侧须在同一分段内，正面和沿长边的画面须各自支持场边梯段", () => {
  const { 切镜: cuts, 局部外观: view } = field.路线;
  const frames = (id, film) => {
    const clip = evidence.sources.find((s) => s.id === id);
    expect(clip.id.split("-")[0].toUpperCase()).toBe(film);
    return (clip.locator.match(/\d+\.\d+/g) ?? []).map(Number);
  };
  expect(cuts).toHaveLength(2);
  for (const [i, id] of ["v1-dining", "v1"].entries()) {
    const cut = cuts[i];
    const cited = frames(id, cut.来源);
    const at = cited.indexOf(cut.前帧秒);
    expect(at).toBeGreaterThanOrEqual(0);
    expect(cited[at + 1]).toBe(cut.后帧秒);
    expect(cut.前帧秒).toBeLessThan(cut.后帧秒);
  }
  expect(view.画面秒).toBeGreaterThan(cuts[1].后帧秒);
  expect(frames("v1", view.来源)).toContain(view.画面秒);
  expect(frames("v2", view.沿长边对照)).toContain(view.对照画面秒);
  const stairs = evidence.edges.find((e) => e.id === "HY2");
  expect(stairs.basis).toEqual(expect.arrayContaining(["v1", "v2"]));
  expect(stairs.steps).toBeNull();
});

test("同片楼间辨向片段仅用于 HY1，不跨切镜给场边阶梯定数", () => {
  const verifyClip = (id, marks, targets) => {
    const clip = evidence.sources.find((s) => s.id === id);
    expect(clip.locator.match(/\d+\.\d+/g)).toEqual(expect.arrayContaining(marks));
    expect(evidence.edges.filter((e) => e.basis.includes(id)).map((e) => e.id)).toEqual(targets);
  };
  verifyClip("v1-dining", ["7.200", "7.833", "9.400", "9.833", "9.867"], ["HY1"]);
  verifyClip("v2-turn", ["563.076", "564.010"], ["HY1"]);
  verifyClip("v1", ["22.767", "22.800", "22.833"], ["HY1", "HY2", "track"]);
  verifyClip(
    "v2",
    ["820.243", "824.043", "827.476", "831.310", "835.510", "872.710"],
    ["HY1", "crossing", "HY2", "track"],
  );
});

test("实景只支持次序和可见属性，真实几何、开放及实走仍待核", () => {
  const r = validate(evidence);
  expect(r.ok).toBe(true);
  expect(r.staticDirections).toEqual({ outbound: null, inbound: null });
  expect(r.gameWalkVerified).toBe(false);
  expect(r.fieldVerified).toBe(false);
});
test("每处引用都要命中来源允许的通行面，追加有效依据不能抵消误引", () => {
  expect(validate(evidence).basisScopeChecked).toBe(true);
  for (const source of evidence.sources) {
    for (const [i, edge] of evidence.edges.entries()) {
      const d = structuredClone(evidence);
      d.edges[i].basis = [...new Set([...edge.basis, source.id])];
      const allowed = source.basisFor.includes(edge.id);
      const r = validate(d);
      expect(r.ok, source.id + " / " + edge.id).toBe(allowed);
      expect(r.basisScopeChecked).toBe(allowed);
      if (!allowed) expect(r.errors.map((e) => e.code)).toContain("SOURCE_SCOPE");
    }
  }
  for (const id of ["dining", "v1-dining", "v2-turn"]) {
    const d = structuredClone(evidence);
    d.edges[2].basis = [id];
    expect(validate(d).errors.map((e) => e.code)).toContain("SOURCE_SCOPE");
  }
});

test("1.2 证据按旧结构读取，未声明路段的文件不报告适用范围已核", () => {
  const legacy = structuredClone(evidence);
  legacy.routeId = "legacy";
  delete legacy.continuation;
  legacy.edges.splice(2);
  legacy.nodes.splice(3);
  for (const s of legacy.sources)
    s.basisFor = s.basisFor.filter((id) => legacy.edges.some((e) => e.id === id));
  legacy.schemaVersion = "1.3.0";
  expect(validate(legacy).basisScopeChecked).toBe(true);
  legacy.schemaVersion = "1.2.0";
  expect(validate(legacy).ok).toBe(false);
  for (const source of legacy.sources) delete source.basisFor;
  expect(validate(legacy).ok).toBe(true);
  expect(validate(legacy).basisScopeChecked).toBe(false);
  expect(validate(example).basisScopeChecked).toBe(false);
  const d = structuredClone(evidence);
  const source = d.sources.find((s) => s.id === "v1-dining");
  for (const bad of [[], ["HY1", "HY1"], ["HY1", "missing"], ["HY2"]]) {
    source.basisFor = bad;
    expect(validate(d).errors.map((e) => e.code)).toContain("SOURCE_SCOPE");
  }
  delete source.basisFor;
  expect(validate(d).errors.map((e) => e.code)).toContain("SOURCE_SCOPE");
});

test("合成等步长梯可正反求解", () => {
  const r = validate(example);
  expect(r.ok).toBe(true);
  expect(r.staticDirections).toEqual({ outbound: true, inbound: true });
  expect(r.projectionM).toEqual({ ramp: 4, stairs: 1.2, track: 2 });
});
test("海韵各段的方向、证据和实测空值分别保留", () => {
  const r = validate(evidence);
  expect(r.projectionM).toBeNull();
  expect(evidence.routeId).toBe("HY-01");
  const route = evidence.traversals.outbound.map((id) => evidence.edges.find((e) => e.id === id));
  expect(route.map((e) => [e.kind, e.heightChange])).toEqual([
    ["ramp", "down"],
    ["path", "down"],
  ]);
  const after = evidence.continuation.map((id) => evidence.edges.find((e) => e.id === id));
  expect(after.map((e) => [e.kind, e.heightChange])).toEqual([
    ["stairs", "up"],
    ["track", null],
  ]);
  expect(route[0].to).not.toBe(after[0].from);
  expect(route[1].to).toBe(after[0].from);
  const { 口述核对: report, 后续参照: beyond } = field.路线;
  expect(report.门向).toContain("门朝马路");
  expect(report.起点).toContain("临路门口的地面");
  expect(report.终点).toContain("宽阶首级前的阶下地面");
  expect(report.沿程).toContain("连续平缓下坡");
  expect(report.门向方位角度).toBeNull();
  expect(report.门口至阶下实测高差米).toBeNull();
  expect(beyond).toContain("从阶下上宽阶");
  const order = evidence.sources.find((s) => s.id === evidence.requirement.source);
  expect(order.path).toBe("not-code/思明坡梯实景/海韵来源.json");
  expect(order.scope).toContain("连续平缓下坡");
  const role = (id) => evidence.nodes.find((node) => node.id === id).role;
  expect(role(evidence.requirement.start)).toMatch(/临路正门.*金字门头.*蓝斜栏.*门阶外.*路面/);
  expect(role(evidence.requirement.end)).toContain("第一道可上立面前的阶下铺地");
  const { 相对高低: levels, 面向田径场: facing } = field.路线;
  expect([facing.左侧, facing.右侧]).toEqual(["306", "099"]);
  expect(levels.坡脚).toBe("低于平台");
  expect(levels.梯脚).toBe("低于平台");
  expect(levels.起点相对平台).toBeNull();
  expect(levels.坡脚与梯脚是否重合).toBeNull();
  for (const key of [
    "过路点",
    "坡率",
    "接缝高差米",
    "梯脚相对平台高差米",
    "起点相对平台高差米",
    "支撑尺寸米",
    "当前双向通行",
  ])
    expect(field.路线[key], key).toBeNull();
  expect(
    evidence.edges.every((e) => e.steps === null && e.widthM === null && e.centerline === null),
  ).toBe(true);
  expect(route[1].basis).toEqual(expect.arrayContaining(["v2", "v11"]));
  expect(evidence.sources.find((s) => s.id === "map").grade).toBe("D");
  for (const s of [...evidence.sources, ...example.sources]) {
    if (s.path.startsWith("https://")) expect(new URL(s.path).protocol).toBe("https:");
    else expect(existsSync(new URL("../../../" + s.path, import.meta.url))).toBe(true);
  }
});

test("非等进深独立累计，不能与均一踏深并用", () => {
  const d = structuredClone(example);
  const step = d.edges[1].steps;
  step.runM = null;
  step.runsFromTopM = [0.1, 0.2, 0.4, 0.5];
  expect(validate(d).ok).toBe(true);
  step.runM = 0.3;
  expect(validate(d).errors.map((e) => e.code)).toContain("STAIR_RUN");
  step.runM = null;
  step.runsFromTopM = [0.6, 0.6];
  expect(validate(d).errors.map((e) => e.code)).toContain("STAIR_RUN");
});

test("未支持的 schema 约束与外部引用均报错", () => {
  expect(() => compile({ oneOf: [] })).toThrow();
  expect(() => compile({ $ref: "https://example.org/schema" })).toThrow();
  expect(() => compile({ $defs: {}, $ref: "#/$defs/missing" })).toThrow();
});

test("实景依据允许口述、实拍及官方说明，估算和图签只能作补充", () => {
  const d = structuredClone(evidence);
  const edge = d.edges[3];
  const map = d.sources.find((s) => s.id === "map");
  map.kind = "inference";
  for (const [i, key] of [
    [0, "order"],
    [2, "v2"],
    [3, "site"],
  ]) {
    d.edges[i].basis = ["map", key];
    expect(validate(d).ok).toBe(true);
  }
  for (const basis of [["map"], ["frame"], ["unmeasured"], ["map", "frame", "unmeasured"]]) {
    edge.basis = basis;
    const r = validate(d);
    expect(r.errors.map((e) => e.code)).toContain("BASIS");
    expect(r.planConnected).toBe(false);
  }
});

test("来源类型和证据等级不可互换", () => {
  const d = structuredClone(evidence);
  const source = d.sources.find((s) => s.id === "map");
  for (const [kind, grade] of [
    ["inference", "A"],
    ["inference", "B"],
    ["inference", "C"],
    ["registry", "A"],
    ["documentation", "A"],
    ["observation", "D"],
  ]) {
    Object.assign(source, { kind, grade });
    expect(validate(d).errors.map((e) => e.code)).toContain("SOURCE_GRADE");
  }
});

test("以对象调用时拒绝稀疏数组，缺坐标和缺节点都在结构检查时报错", () => {
  for (const omit of [
    (d) => delete d.nodes[0],
    (d) => delete d.nodes[0].xyz[0],
    (d) => delete d.edges[0].centerline[1],
    (d) => delete d.traversals.inbound[0],
  ]) {
    const d = structuredClone(example);
    omit(d);
    const r = validate(d);
    expect(r.ok).toBe(false);
    expect(r.stage).toBe("schema");
    expect(r.errors[0].code).toBe("SCHEMA");
  }
});

test("直坡按平面方向和高度各自验算，坡度再小也不能掩盖横向偏折", () => {
  const d = structuredClone(example);
  const ramp = d.edges[0];
  const line = ramp.centerline;
  line[0] = d.nodes[0].xyz = [0, 0.399, 0];
  line.splice(1, 0, [2, 0.3995, 0.6]);
  expect(validate(d).errors.map((e) => e.code)).toContain("RAMP");
  line[1][2] = 0.00005;
  expect(validate(d).ok).toBe(true);
  line[1][2] = 0.0002;
  expect(validate(d).errors.map((e) => e.code)).toContain("RAMP");

  // 5-12-13 斜向下坡。沿高程单调但水平折返仍不连成直坡。
  line[0] = d.nodes[0].xyz = [-1, 1.4, -12];
  ramp.heightChange = "down";
  line[1] = [1.5, 0.9, -6];
  expect(validate(d).projectionM.ramp).toBe(13);
  line.splice(2, 0, [1.4999, 0.89999, -6.00024]);
  expect(validate(d).errors.map((e) => e.code)).toContain("RAMP");
});

test("计算中的无穷投影、无穷高差和不可精确表示的层号不能生成可查路线", () => {
  for (const mutate of [
    (d) => (d.nodes[3].xyz = d.edges[2].centerline[1] = [1.5e308, 1, 1.5e308]),
    (d) => d.edges[2].centerline.splice(1, 0, [6, 1e308, 0], [6.5, -1e308, 0]),
    (d) => {
      for (const n of d.nodes) n.level = 2 ** 53;
      for (const e of d.edges) e.levels = [2 ** 53, 2 ** 53];
    },
    (d) => (d.background[0].level = -(2 ** 53)),
  ]) {
    const d = structuredClone(example);
    mutate(d);
    const r = validate(d);
    expect(r.ok).toBe(false);
    expect(r.projectionM).toBeNull();
    expect(r.errors.map((e) => e.code)).toContain("RANGE");
  }
});

test("内部校差不能让零高差的支撑面通过梯段校验", () => {
  const d = structuredClone(example);
  const stairs = d.edges[1];
  stairs.heightChange = "level";
  stairs.steps.riseM = 0.00002;
  stairs.centerline[1][1] = d.nodes[2].xyz[1] = d.edges[2].centerline[0][1] = 0.4;
  d.edges[2].heightChange = "up";
  expect(validate(d).errors.map((e) => e.code)).toContain("STAIR_RISE");
});

const negative = [
  ["倒置公寓坡向", "HY_DIRECTION", (d) => (d.edges[0].heightChange = "up"), evidence],
  ["后续宽阶倒置", "HY_DIRECTION", (d) => (d.edges[2].heightChange = "down"), evidence],
  ["楼间替代临路门前", "HY_SCOPE", (d) => (d.requirement.fromPlace = "330"), evidence],
  ["旧起坡处", "HY_SCOPE", (d) => (d.requirement.start = "HY0"), evidence],
  ...["slope-foot", "exit", "HY3"].map((end) => [
    "终点 " + end,
    "HY_SCOPE",
    (d) => (d.requirement.end = end),
    evidence,
  ]),
  ["过路接缝回升", "HY_DIRECTION", (d) => (d.edges[1].heightChange = "up"), evidence],
  ["分镜代替缓降口述", "HY_BASIS", (d) => (d.edges[1].basis = ["v2", "v11"]), evidence],
  ["过路假定齐平", "HY_DIRECTION", (d) => (d.edges[1].heightChange = "level"), evidence],
  ["漏记后续", "COVERAGE", (d) => delete d.continuation, evidence],
  ["后续重复引用", "COVERAGE", (d) => (d.continuation[1] = "HY2"), evidence],
  ["后续断开", "DISCONNECTED", (d) => (d.edges[2].from = "slope-foot"), evidence],
  ["后续回环", "CYCLE", (d) => (d.edges[3].to = "slope-foot"), evidence],
  ["旧格式越权", "CONTINUATION", (d) => (d.schemaVersion = "1.3.0"), evidence],
  ["合成几何跳段", "CONTINUATION", (d) => (d.continuation = ["track"])],
  ["遗漏横路", "HY_ORDER", (d) => (d.edges[1].kind = "landing"), evidence],
  ["现场几何冒填", "UNKNOWN", (d) => (d.edges[2].steps = example.edges[1].steps), evidence],
  ["现场通行冒填", "UNKNOWN", (d) => (d.edges[0].directions.reverse = true), evidence],
  ["坡角冒充实测", "SOURCE_GRADE", (d) => (d.sources[0].grade = "S"), evidence],
  ["无出处的观察", "REFERENCE", (d) => (d.edges[1].basis = ["missing"]), evidence],
  ["同一来源重复", "BASIS", (d) => (d.edges[1].basis = ["v2", "v2"]), evidence],
  ["重复编号", "DUPLICATE_ID", (d) => d.nodes.push(structuredClone(d.nodes[0]))],
  ["错误升降声明", "HEIGHT_CHANGE", (d) => (d.edges[1].heightChange = "down")],
  ["缺宽度", "MISSING", (d) => (d.edges[1].widthM = null)],
  ["零进深", "SCHEMA", (d) => (d.edges[1].steps.runM = 0)],
  ["未登记额外字段", "SCHEMA", (d) => (d.nodes[0].extra = 0)],
  ["错层", "LEVEL", (d) => (d.edges[1].levels[0] = 1)],
  ["反坡", "RAMP", (d) => d.edges[0].centerline.splice(1, 0, [2, -0.2, 0])],
  ["断坡", "BREAK", (d) => d.edges[0].centerline.splice(1, 0, [0, 0.2, 0])],
  ["水平接缝", "SEAM", (d) => (d.edges[1].centerline[0][2] += 0.01)],
  ["垂直接缝", "SEAM", (d) => (d.edges[2].centerline[0][1] += 0.01)],
  ["踏步投影", "STAIR_RUN", (d) => (d.edges[1].steps.runM = 0.4)],
  ["误计一级", "STAIR_RISE", (d) => (d.edges[1].steps.count = 3)],
  ["梯段升降颠倒", "STAIR_RISE", (d) => (d.edges[1].steps.direction = "down")],
  ["正反异线", "REVERSE", (d) => d.traversals.inbound.pop()],
  ["单向阻断", "ONE_WAY", (d) => (d.edges[1].directions.reverse = false)],
  ["平行坡梯", "DISCONNECTED", (d) => (d.edges[1].from = "start")],
  ["次序倒置", "ORDER", (d) => d.traversals.outbound.reverse()],
  ["坐标污染", "FRAME", (d) => (d.frame = evidence.frame)],
  ["冒充实测", "SCHEMA", (d) => (d.uncertainty.surveyed = true)],
  ["分辨率当误差", "SCHEMA", (d) => (d.uncertainty.verticalErrorM = 0.2)],
  ["几何升格", "PROVENANCE", (d) => (d.nodes[0].grade = "S")],
  ["未登记来源", "REFERENCE", (d) => (d.edges[0].source = "not-found")],
  ["空值充零", "UNKNOWN", (d) => (d.nodes[0].xyz = [0, 0, 0]), evidence],
  ["无地面", "GROUND", (d) => (d.background[0].kind = "water")],
  ["非有限坐标", "SCHEMA", (d) => (d.nodes[0].xyz[0] = Infinity)],
];
for (const [name, code, mutate, original = example] of negative)
  test("拒绝" + name, () => {
    const d = structuredClone(original);
    mutate(d);
    const r = validate(d);
    expect(r.ok).toBe(false);
    expect(r.errors.map((e) => e.code)).toContain(code);
  });
