// 本工具只读。本地 JSON → 结构校验 → 证据边界 → 支撑面与双向拓扑。
import { readFileSync } from "node:fs";
import { isDeepStrictEqual as equal } from "node:util";
import { compile } from "./schema-check.mjs";

const validateStructure = compile(
  JSON.parse(
    readFileSync(
      new URL("../../../data/survey/spatial/route.schema.json", import.meta.url),
      "utf8",
    ),
  ),
);
export const EPS = 0.0001; // 米，数据内部一致性。绝不解释成现场误差或游戏门槛。
const hdist = ([x, , z], [a, , b]) => Math.hypot(x - a, z - b);
const gap = (a, b) => Math.hypot(hdist(a, b), a[1] - b[1]);
const near = (a, b) => Math.abs(a - b) <= EPS;
const known = (x) => x !== null;

// 按端点连线分别核对前进里程、横向偏离和高度。只核坡率会漏掉缓坡上的横折。
function straightRamp(line) {
  const a = line[0],
    b = line.at(-1);
  const length = hdist(a, b),
    dy = b[1] - a[1];
  if (!Number.isFinite(length) || length <= EPS || Math.abs(dy) <= EPS) return false;
  const ux = (b[0] - a[0]) / length,
    uz = (b[2] - a[2]) / length;
  let previous = 0;
  for (let i = 1; i < line.length; i++) {
    const [x, y, z] = line[i];
    const dx = x - a[0],
      dz = z - a[2];
    const along = dx * ux + dz * uz,
      across = dz * ux - dx * uz;
    if (
      along <= previous ||
      !near(across, 0) ||
      Math.sign(y - line[i - 1][1]) !== Math.sign(dy) ||
      !near(y, a[1] + dy * (along / length))
    )
      return false;
    previous = along;
  }
  return true;
}

export function validate(d) {
  const errors = validateStructure(d);
  if (errors.length) return { ok: false, stage: "schema", errors };
  const fail = (code, path, detail) => errors.push({ code, path, detail });
  const index = (rows, name) => {
    const map = new Map();
    for (const r of rows) {
      if (map.has(r.id)) fail("DUPLICATE_ID", name, r.id);
      map.set(r.id, r);
    }
    return map;
  };
  const sources = index(d.sources, "sources"),
    nodes = index(d.nodes, "nodes"),
    edges = index(d.edges, "edges");
  const context = index(d.background, "background");
  const isEvidence = d.mode === "evidence",
    fixture = d.mode === "fixture";
  const scoped = isEvidence && d.schemaVersion !== "1.2.0";
  const rules = d.requirement;
  if ((fixture ? "SYNTHETIC-1" : "SIM-1") !== d.frame.id)
    fail("FRAME", "frame", "场景与坐标基准不匹配");
  if (!d.background.some((b) => b.kind === "ground")) fail("GROUND", "background", "缺独立地面");
  for (const b of d.background)
    if (edges.has(b.id)) fail("LAYER", b.id, "背景和支撑面不可共用编号");
  for (const s of sources.values()) {
    if (scoped !== Object.hasOwn(s, "basisFor"))
      fail("SOURCE_SCOPE", s.id, "从 1.3.0 起仅实景来源须声明适用路段");
    if (s.basisFor) {
      if (new Set(s.basisFor).size !== s.basisFor.length)
        fail("SOURCE_SCOPE", s.id, "适用路段重复");
      for (const edge of s.basisFor)
        if (!edges.has(edge)) fail("SOURCE_SCOPE", s.id, "未知适用路段 " + edge);
    }
    if ((s.kind === "testimony") !== (s.grade === null)) fail("SOURCE_GRADE", s.id, "口述单列");
    if (s.kind === "illustration" && (s.grade !== "D" || !fixture))
      fail("SOURCE_GRADE", s.id, "合成来源仅用于 D 级示例");
    if (s.grade === "S") fail("SOURCE_GRADE", s.id, "无测量基准的版本不能声明实测");
    if ((s.kind === "observation") !== (s.grade === "A"))
      fail("SOURCE_GRADE", s.id, "A 级限于实拍可辨部分");
    if (s.kind === "inference" && s.grade !== "D")
      fail("SOURCE_GRADE", s.id, "推算必须单列为 D 级");
    if (s.kind === "code" && s.grade !== "C") fail("SOURCE_GRADE", s.id, "模型代码按 C 级");
  }
  const source = sources.get(rules.source);
  if (!source) fail("REFERENCE", "requirement", rules.source);
  if (
    (isEvidence ? "reported" : fixture ? "test-only" : "model-only") !== rules.confidence ||
    (isEvidence && source?.kind !== "testimony") ||
    (fixture && source?.kind !== "illustration") ||
    (!isEvidence && !fixture && !["C", "D"].includes(source?.grade))
  )
    fail("CONFIDENCE", "requirement", "置信度超出模式或来源");
  for (const r of [...nodes.values(), ...edges.values(), ...context.values()]) {
    const src = sources.get(r.source);
    if (!src) fail("REFERENCE", r.id, r.source);
    else if (
      src.grade !== r.grade ||
      (isEvidence
        ? r.grade !== "E"
        : fixture
          ? r.grade !== "D" || src.kind !== "illustration"
          : !["C", "D"].includes(r.grade))
    )
      fail("PROVENANCE", r.id, "几何等级与来源不匹配或越界");
  }
  for (const r of [...d.nodes, ...d.background]) {
    if (known(r.level) && !Number.isSafeInteger(r.level))
      fail("RANGE", r.id, "层号超出安全整数范围");
  }
  for (const n of d.nodes) {
    if (known(n.level) === isEvidence || known(n.xyz) === isEvidence)
      fail("UNKNOWN", n.id, "节点有缺失或冒填");
  }
  for (const b of d.background) {
    if (known(b.profile) === isEvidence || (isEvidence && known(b.level)))
      fail("UNKNOWN", b.id, "背景断面混入错误层");
  }
  const lengths = Object.create(null);
  for (const e of d.edges) {
    if (new Set(e.basis).size !== e.basis.length) fail("BASIS", e.id, "重复登记同一来源");
    for (const ref of e.basis) {
      const entry = sources.get(ref);
      if (!entry) fail("REFERENCE", e.id, ref);
      else if (scoped && !entry.basisFor?.includes(e.id))
        fail("SOURCE_SCOPE", e.id, "来源不适用于该段 " + ref);
      else if ((fixture && entry.kind !== "illustration") || (isEvidence && entry.kind === "code"))
        fail("BASIS", e.id, "几何依据和实景观察不得混用");
    }
    if (
      isEvidence &&
      !e.basis.some((ref) => {
        const src = sources.get(ref);
        return src?.kind === "testimony" || src?.grade === "A" || src?.grade === "B";
      })
    )
      fail("BASIS", e.id, "实景段须有口述、实拍或官方资料支撑");
    const a = nodes.get(e.from),
      b = nodes.get(e.to);
    if (!a || !b || a === b) {
      fail("ENDPOINT", e.id, "端点不存在或自环");
      continue;
    }
    if (!equal(e.levels, [a.level, b.level])) fail("LEVEL", e.id, "接点层号和面两端不符");
    if (a.level !== b.level && !["stairs", "ramp", "threshold"].includes(e.kind))
      fail("LEVEL", e.id, "未声明垂直接驳");
    const fields = [
      e.centerline,
      e.widthM,
      ...e.levels,
      e.directions.forward,
      e.directions.reverse,
    ];
    if (isEvidence) {
      if ([...fields, e.steps].some(known)) fail("UNKNOWN", e.id, "未核实几何或方向应为 null");
      continue;
    }
    if (fields.some((x) => !known(x))) {
      fail("MISSING", e.id, "可计算模式缺少几何或通行属性");
      continue;
    }
    const p = e.centerline;
    if (!a.xyz || !b.xyz) continue;
    if (gap(a.xyz, p[0]) > EPS || gap(b.xyz, p.at(-1)) > EPS)
      fail("SEAM", e.id, "面端点与连接点存在平面或高度缝隙");
    const dy = p.at(-1)[1] - p[0][1];
    const sign = Math.abs(dy) <= EPS ? "level" : dy > 0 ? "up" : "down";
    if (e.heightChange !== sign) fail("HEIGHT_CHANGE", e.id, "端点高差与记录的正向升降不符");
    if (e.kind === "ramp" && !straightRamp(p))
      fail("RAMP", e.id, "等坡直坡存在横折、变坡或反向，分坡请另建面");
    let length = 0;
    for (let i = 1; i < p.length; i++) {
      const dxz = hdist(p[i - 1], p[i]),
        rise = p[i][1] - p[i - 1][1];
      if (e.kind === "threshold") {
        if (p.length !== 2 || dxz > EPS) fail("THRESHOLD", e.id, "门槛须在同一平面坐标接驳");
      } else if (dxz <= EPS) fail("BREAK", e.id, "面内水平长度为零或竖直断裂");
      if (!Number.isFinite(dy) || !Number.isFinite(rise) || !Number.isFinite(length + dxz))
        fail("RANGE", e.id, "高差或累计水平长度超出数值范围");
      if (["floor", "landing"].includes(e.kind) && !near(p[i][1], p[0][1]))
        fail("LEVEL", e.id, "平层面内跨高程");
      if (e.kind !== "threshold") length += dxz;
    }
    lengths[e.id] = +length.toFixed(6);
    if (e.kind === "stairs") {
      if (!e.steps) {
        fail("STAIR_PARAMS", e.id, "缺踏步参数");
        continue;
      }
      const t = e.steps;
      const varied = Array.isArray(t.runsFromTopM);
      const overlap = t.toeOverlapM ?? 0;
      if (overlap >= t.riseM || (overlap > 0 && e.levels.some((n) => n !== 0)))
        fail("TOE", e.id, "遮覆量须小于一级踏高，仅可用于室外梯");
      const lengthByRuns = varied
        ? t.runsFromTopM.reduce((sum, x) => sum + x, 0)
        : t.count * t.runM;
      if (
        p.length !== 2 ||
        varied !== (t.runM === null) ||
        (varied && t.runsFromTopM.length !== t.count) ||
        !near(length, lengthByRuns)
      )
        fail("STAIR_RUN", e.id, "梯段水平投影、累计踏深、级数或表示方式不一致");
      if (
        sign !== t.direction ||
        !near(dy, (t.count * t.riseM - overlap) * (t.direction === "down" ? -1 : 1))
      )
        fail("STAIR_RISE", e.id, "名义高差扣除低侧遮覆量后的净高差或方向错误");
    } else if (e.steps) fail("STAIR_PARAMS", e.id, "非梯面携带踏步参数");
  }
  const { outbound, inbound } = d.traversals;
  if (!equal([...outbound].reverse(), inbound)) fail("REVERSE", "inbound", "回程未沿原面逆序返回");
  const continuation = d.continuation ?? [];
  if (continuation.length && (!isEvidence || d.schemaVersion !== "1.4.0"))
    fail("CONTINUATION", "continuation", "仅 1.4.0 证据可将终点后的参照段单列");
  const covered = [...outbound, ...continuation];
  if (new Set(covered).size !== covered.length || covered.length !== d.edges.length)
    fail("COVERAGE", "outbound", "有环或存在未使用的通行面");
  const visited = new Set(),
    kinds = [];
  const result = {};
  for (const [dir, ids] of Object.entries(d.traversals)) {
    const back = dir === "inbound";
    let at = back ? rules.end : rules.start;
    visited.add(at);
    const pathNodes = new Set([at]);
    let accessible = true;
    for (const id of ids) {
      const e = edges.get(id);
      if (!e) {
        fail("REFERENCE", dir, id);
        accessible = false;
        continue;
      }
      if ((back ? e.to : e.from) !== at) fail("DISCONNECTED", dir, id + " 未连接至 " + at);
      if (!back) kinds.push(e.kind);
      at = back ? e.from : e.to;
      if (pathNodes.has(at)) fail("CYCLE", dir, "路线重复经过节点 " + at);
      pathNodes.add(at);
      visited.add(at);
      if (e.directions[back ? "reverse" : "forward"] === false) {
        fail("ONE_WAY", dir, id);
        accessible = false;
      }
    }
    if (at !== (back ? rules.start : rules.end)) fail("DESTINATION", dir, at);
    result[dir] = isEvidence ? null : accessible;
  }
  let last = rules.end;
  for (const id of continuation) {
    const e = edges.get(id);
    if (!e) {
      fail("REFERENCE", "continuation", id);
      continue;
    }
    if (e.from !== last) fail("DISCONNECTED", "continuation", id + " 未连接至 " + last);
    if (visited.has(e.to)) fail("CYCLE", "continuation", "参照段重复经过节点 " + e.to);
    visited.add(e.to);
    last = e.to;
  }
  for (const key of nodes.keys()) if (!visited.has(key)) fail("ORPHAN", key, "孤立接点");
  const core = kinds
    .filter((k) => rules.orderedKinds.includes(k))
    .filter((k, i, list) => k !== list[i - 1]);
  if (!equal(core, rules.orderedKinds)) fail("ORDER", "outbound", "未按约定次序经过各类面");
  // 仅对这条已定位的证据序列约束相对高低，不推断绝对高度、长度或踏步总数。
  if (d.routeId === "HY-01") {
    if (
      !isEvidence ||
      rules.fromPlace !== "099" ||
      rules.toPlace !== "321" ||
      rules.start !== "dining-road" ||
      rules.end !== "stair-foot"
    )
      fail("HY_SCOPE", "requirement", "从第二餐厅临路门阶外到田径场首级前的阶下铺地");
    if (
      !equal(rules.orderedKinds, ["ramp", "path"]) ||
      !equal(outbound, ["HY1", "crossing"]) ||
      !equal(kinds, ["ramp", "path"]) ||
      edges.get("HY1")?.to !== "slope-foot" ||
      !equal(continuation, ["HY2", "track"]) ||
      !equal(
        continuation.map((id) => edges.get(id)?.kind),
        ["stairs", "track"],
      ) ||
      edges.get("HY2")?.to !== "exit" ||
      last !== "HY3"
    )
      fail("HY_ORDER", "outbound", "须穿过横路，阶下止步。宽阶、平台与跑道另核");
    if (
      !equal(
        covered.map((id) => edges.get(id)?.heightChange),
        ["down", "down", "up", null],
      )
    )
      fail("HY_DIRECTION", "outbound", "门前至阶下连续缓降，上阶另计，平台接跑道高差未知");
    if (!outbound.every((id) => edges.get(id)?.basis.includes(rules.source)))
      fail("HY_BASIS", "outbound", "全段缓降须直接引用口述，分镜不能证明连续走势");
  }
  const ok = errors.length === 0;
  return {
    ok,
    routeId: d.routeId,
    mode: d.mode,
    version: d.dataVersion,
    basisScopeChecked: scoped && ok,
    stage: "topology",
    errors,
    planConnected: ok,
    staticDirections: ok ? result : null,
    projectionM: ok && !isEvidence ? lengths : null,
    fieldVerified: false,
    gameWalkVerified: false,
  };
}
if (import.meta.main) {
  const files = process.argv.slice(2);
  if (!files.length)
    files.push(new URL("../../../data/survey/spatial/haiyun-track.json", import.meta.url));
  for (const file of files) {
    try {
      const report = validate(JSON.parse(readFileSync(file, "utf8")));
      console.log(
        JSON.stringify({ file: typeof file === "string" ? file : "haiyun-track.json", ...report }),
      );
      if (!report.ok && !process.exitCode) process.exitCode = 1;
    } catch (err) {
      console.log(JSON.stringify({ file, ok: false, stage: "read", error: err.message }));
      process.exitCode = 2;
    }
  }
}
