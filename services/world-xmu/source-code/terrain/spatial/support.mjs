// 查询已验证的模型或合成例。背景断面、相机轨迹和墙体都不产生支撑面。
import { readFileSync } from "node:fs";
import { validate } from "./validate.mjs";

const tolerance = 1e-8;
const bound = (v, max) => Math.max(0, Math.min(v, max));
const horizontal = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

// 从顶端计算踏面，阶鼻共边取高侧。反走时仍使用同一组进深。
function stepAt(edge, at, length) {
  const { count, riseM, runM, runsFromTopM: runs, direction } = edge.steps;
  const top = Math.max(edge.centerline[0][1], edge.centerline.at(-1)[1]);
  // 校验允许端点有微小舍入差，先将两端对齐，再按名义进深求踏面。
  const total = runs ? runs.reduce((a, b) => a + b, 0) : runM * count;
  const d = (direction === "up" ? length - at : at) * (total / length);
  let index = 0;
  if (runs) {
    let end = runs[0];
    while (index < count - 1 && d > end + tolerance) end += runs[++index];
  } else index = bound(Math.floor((d - tolerance) / runM), count - 1);
  return { fromTop: index + 1, fromBottom: count - index, footY: top - index * riseM };
}

function surface(edge) {
  const points = edge.centerline;
  const parts = [];
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      size = horizontal(a, b);
    if (edge.kind === "threshold") continue;
    parts.push({ a, b, start: length, size, ux: (b[0] - a[0]) / size, uz: (b[2] - a[2]) / size });
    length += size;
  }
  const [startLevel, endLevel] = edge.levels;
  const base = { edge: edge.id, kind: edge.kind };
  function portal(reverse) {
    const side = reverse ? 0 : 1;
    return {
      ...base,
      at: 0,
      level: edge.levels[side],
      xyz: [...points[side]],
      otherSide: [...points[1 - side]],
    };
  }
  function sample(part, t, side) {
    const { a, b, ux, uz, start, size } = part;
    const at = start + t;
    const step = edge.steps ? stepAt(edge, at, length) : null;
    const y = step?.footY ?? a[1] + (b[1] - a[1]) * (t / size);
    // 异层段不为中途位置虚构单一楼层。端点按节点层号返回。
    const level =
      startLevel === endLevel || at <= tolerance
        ? startLevel
        : at >= length - tolerance
          ? endLevel
          : null;
    return {
      ...base,
      at,
      level,
      xyz: [a[0] + ux * t - uz * side, y, a[2] + uz * t + ux * side],
      step,
    };
  }
  function station(distance, offset, reverse) {
    if (
      !Number.isFinite(distance) ||
      !Number.isFinite(offset) ||
      distance < -tolerance ||
      distance > length + tolerance ||
      Math.abs(offset) > edge.widthM / 2 + tolerance
    )
      return null;
    if (edge.kind === "threshold") return Math.abs(offset) <= tolerance ? portal(reverse) : null;
    const at = bound(reverse ? length - distance : distance, length);
    const part = parts.find((p) => at <= p.start + p.size + tolerance);
    if (!part) return null;
    return sample(part, bound(at - part.start, part.size), reverse ? -offset : offset);
  }
  function hits(x, z) {
    if (edge.kind === "threshold") {
      if (!points.some((p) => Math.hypot(x - p[0], z - p[2]) <= tolerance)) return [];
      return [portal(true), portal(false)];
    }
    const result = [];
    for (const part of parts) {
      const dx = x - part.a[0],
        dz = z - part.a[2];
      const t = dx * part.ux + dz * part.uz,
        side = dz * part.ux - dx * part.uz;
      if (
        t < -tolerance ||
        t > part.size + tolerance ||
        Math.abs(side) > edge.widthM / 2 + tolerance
      )
        continue;
      const hit = sample(part, bound(t, part.size), side);
      if (!result.some((q) => Math.abs(q.at - hit.at) <= tolerance)) result.push(hit);
    }
    return result;
  }
  return { station, hits };
}

export function supportIndex(data) {
  const report = validate(data);
  if (!report.ok) throw Error("空间数据未通过校验 " + report.errors.map((e) => e.code).join(","));
  if (data.mode === "evidence") throw Error("实景记录无米制几何，不能查询支撑面");
  const byID = new Map(structuredClone(data.edges).map((edge) => [edge.id, surface(edge)]));
  return {
    // 距离从所选行进方向的起点算，正偏移在行进方向右侧。返回的 at 固定从正向起点算。
    station(id, distance, offset = 0, reverse = false) {
      if (typeof reverse !== "boolean") throw Error("行进方向须为布尔值");
      const part = byID.get(id);
      if (!part) throw Error("未知通行面 " + id);
      return part.station(distance, offset, reverse);
    },
    // 同一平面位置可有楼面、过廊、梯段并存，不按高度排序或自动选最高面。
    supportsAt(x, z, level = null) {
      if (![x, z].every(Number.isFinite) || (level !== null && !Number.isSafeInteger(level)))
        throw Error("查询坐标或层号无效");
      const hits = [];
      for (const entry of byID.values()) hits.push(...entry.hits(x, z));
      return hits.filter((h) => level === null || h.level === level);
    },
  };
}

if (import.meta.main) {
  try {
    const [file, x, z, level, ...extra] = process.argv.slice(2);
    if (!file || !x?.trim() || !z?.trim() || (level !== undefined && !level.trim()) || extra.length)
      throw Error("用法：support.mjs 文件 X Z [层号]");
    const data = JSON.parse(readFileSync(file, "utf8"));
    const hits = supportIndex(data).supportsAt(
      Number(x),
      Number(z),
      level === undefined ? null : Number(level),
    );
    console.log(
      JSON.stringify({
        mode: data.mode,
        frame: data.frame.id,
        hits,
        ambiguous: hits.length > 1,
        fieldVerified: false,
        gameWalkVerified: false,
      }),
    );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 2;
  }
}
