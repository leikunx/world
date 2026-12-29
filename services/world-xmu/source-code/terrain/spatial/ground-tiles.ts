// SIM-1 连续地面分块原型。输入 x,z 和相对游戏零面的高度，单位米。
// 只存地面。楼面、桥、台阶和门槛留在独立的通行图中。
import { createHash } from "node:crypto";

export type Point = [number, number];
export type Extent = { x: number; z: number; w: number; d: number };
export type Spec = Extent & { q: 1 | 5 }; // q 个间隔 / 米
export type Ground = (x: number, z: number) => number | null;
export type Tile = { spec: Spec; raw: Int16Array };
export const missing = -32768,
  headerBytes = 64,
  cmPerM = 100;
export const edges = ["west", "east", "north", "south"] as const;
export type Edge = (typeof edges)[number];
export const opposite: Record<Edge, Edge> = {
  west: "east",
  east: "west",
  north: "south",
  south: "north",
};
export const id = (s: Spec) => [s.x, s.z, s.w, s.d, s.q].join("/");
export const count = (s: Spec) => (s.w * s.q + 1) * (s.d * s.q + 1);
function verifyExtent(b: Extent) {
  if (
    ![b.x, b.z, b.w, b.d].every(Number.isSafeInteger) ||
    b.w <= 0 ||
    b.d <= 0 ||
    Math.max(Math.abs(b.x), Math.abs(b.z), Math.abs(b.x + b.w), Math.abs(b.z + b.d), b.w, b.d) >
      1000000
  )
    throw Error("范围必须是有效的 SIM-1 整米边界");
}
function verifySpec(s: Spec) {
  verifyExtent(s);
  if ((s.q !== 1 && s.q !== 5) || s.w > 32 || s.d > 32)
    throw Error("分块只允许 1 m 或 0.2 m，单边最多 32 m");
}
// 即使边上的点都能读到，也不能接受截短、错型或错分辨率的内存块。
function verifyTile({ spec, raw }: Tile) {
  verifySpec(spec);
  if (!(raw instanceof Int16Array) || raw.length !== count(spec)) throw Error("载荷类型或长度错误");
}
// 只处理严格凸的单环。多块取并集，边界接触不计为正面积交叠。
// 先检验矩形的两条轴，再检验每条有向边。矩形在法向的最大值须在环的内侧。
function region(ring: Point[], b: Extent) {
  if (
    !Array.isArray(ring) ||
    ring.length < 3 ||
    Array.from(ring).some(
      (p) =>
        !Array.isArray(p) ||
        p.length !== 2 ||
        !Number.isFinite(p[0]) ||
        !Number.isFinite(p[1]) ||
        p[0] < b.x ||
        p[0] > b.x + b.w ||
        p[1] < b.z ||
        p[1] > b.z + b.d,
    )
  )
    throw Error("选区须有三个以上有效点并位于指定域内");
  const xs = ring.map((p) => p[0]),
    zs = ring.map((p) => p[1]);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minZ = Math.min(...zs),
    maxZ = Math.max(...zs);
  // 平移到较大的 SIM-1 坐标时，十进制顶点的共线关系会有浮点尾差。
  // 按坐标量级估计单轴误差，再按两向量的分量和换算为叉积容差。
  const tol =
    8 *
    Number.EPSILON *
    Math.max(1, Math.abs(minX), Math.abs(maxX), Math.abs(minZ), Math.abs(maxZ));
  function sideOf(nx: number, nz: number, dx: number, dz: number) {
    const dot = nx * dx + nz * dz;
    const limit = tol * (Math.abs(nx) + Math.abs(nz) + Math.abs(dx) + Math.abs(dz));
    return Math.abs(dot) <= limit ? 0 : Math.sign(dot);
  }
  let winding = 0;
  const planes = ring.map(([x, z], i) => {
    const j = (i + 1) % ring.length;
    const [x1, z1] = ring[j]!;
    const nx = z - z1,
      nz = x1 - x;
    for (const [k, p] of ring.entries()) {
      if (k === i || k === j) continue;
      const side = sideOf(nx, nz, p[0] - x, p[1] - z);
      if (!winding) winding = side;
      if (!winding || winding * side <= 0) throw Error("选区须严格凸，不可重复首点");
    }
    return { x, z, nx: winding * nx, nz: winding * nz };
  });
  return (x: number, z: number, w: number, d: number) => {
    if (maxX <= x + tol || minX >= x + w - tol || maxZ <= z + tol || minZ >= z + d - tol)
      return false;
    return planes.every(
      (p) => sideOf(p.nx, p.nz, x + (p.nx > 0 ? w : 0) - p.x, z + (p.nz > 0 ? d : 0) - p.z) > 0,
    );
  };
}
export function plan(b: Extent, side: number, regions: Point[][] | "all" = []) {
  verifyExtent(b);
  if (!Number.isSafeInteger(side) || side < 1 || side > 32) throw Error("无效块边长");
  const nx = Math.ceil(b.w / side),
    nz = Math.ceil(b.d / side);
  if (nx * nz > 2e6) throw Error("请缩小范围后分批计算");
  if (regions !== "all" && !Array.isArray(regions)) throw Error("选区须为凸环列表或 all");
  const rings = regions === "all" ? [] : Array.from(regions, (r) => region(r, b));
  const out: Spec[] = [];
  for (let i = 0; i < nz; i++)
    for (let j = 0; j < nx; j++) {
      const x = b.x + j * side,
        z = b.z + i * side,
        w = Math.min(side, b.w - j * side),
        d = Math.min(side, b.d - i * side);
      const fine = regions === "all" || rings.some((intersects) => intersects(x, z, w, d));
      out.push({ x, z, w, d, q: fine ? 5 : 1 });
    }
  // 先计算 1 m 整网，再按每个精细块的内部与独有边分别加点。
  let unique = (b.w + 1) * (b.d + 1),
    stored = 0,
    fineArea = 0,
    fineTiles = 0,
    largest = 0;
  for (const [i, s] of out.entries()) {
    stored += count(s);
    largest = Math.max(largest, count(s));
    if (s.q === 1) continue;
    const { w, d } = s;
    fineTiles++;
    fineArea += w * d;
    unique += (5 * w - 1) * (5 * d - 1) - (w - 1) * (d - 1);
    // 边界端点已在整米网内。与左侧、上侧细块共用的边只计一次。
    const west = i % nx > 0 && out[i - 1]!.q === 5;
    const north = i >= nx && out[i - nx]!.q === 5;
    unique += 4 * (w + d + (west ? 0 : d) + (north ? 0 : w));
  }
  const bytes = (n: number) => ({ int16cm: 2 * n, float32: 4 * n });
  const billed = (n: number, k: number) => ({
    int16cm: 2 * n + headerBytes * k,
    float32: 4 * n + headerBytes * k,
  });
  return {
    specs: out,
    summary: {
      extent: { ...b },
      sideM: side,
      nx,
      nz,
      tiles: out.length,
      fineTiles,
      fineAreaM2: fineArea,
      uniqueNodes: unique,
      storedNodes: stored,
      repeatedNodes: stored - unique,
      sharedPayloadBytes: bytes(unique),
      independentBytes: billed(stored, out.length),
      largestFileBytes: billed(largest, 1),
    },
  };
}

export function make(s: Spec, get: Ground): Tile {
  verifySpec(s);
  const raw = new Int16Array(count(s));
  let k = 0;
  for (let j = 0; j <= s.d * s.q; j++)
    for (let i = 0; i <= s.w * s.q; i++) {
      const h = get((s.x * s.q + i) / s.q, (s.z * s.q + j) / s.q);
      if (h === null) {
        raw[k++] = missing;
        continue;
      }
      if (!Number.isFinite(h) || h < -327.67 || h > 327.67)
        throw Error("无效高度或高度超出厘米编码范围");
      raw[k++] = Math.round(h * cmPerM);
    }
  return { spec: { ...s }, raw };
}
function digest(b: Buffer) {
  return createHash("sha256").update(b.subarray(0, 32)).update(b.subarray(headerBytes)).digest();
}
export function encode(t: Tile) {
  const { spec: s, raw } = t;
  verifyTile(t);
  const b = Buffer.alloc(headerBytes + 2 * raw.length);
  b.write("XMT1", 0, "ascii");
  b[4] = 1;
  b[5] = 1;
  b[6] = s.q;
  b[7] = 1; // version, SIM-1, q, Int16LE
  b.writeInt32LE(s.x, 8);
  b.writeInt32LE(s.z, 12);
  b.writeUInt16LE(s.w, 16);
  b.writeUInt16LE(s.d, 18);
  b.writeUInt16LE(s.w * s.q + 1, 20);
  b.writeUInt16LE(s.d * s.q + 1, 22);
  b.writeInt16LE(missing, 24);
  b.writeUInt16LE(cmPerM, 26);
  b.writeUInt32LE(raw.length, 28);
  for (const [i, value] of raw.entries()) b.writeInt16LE(value, headerBytes + i * 2);
  digest(b).copy(b, 32);
  return b;
}
export function decode(b: Buffer, expected?: Spec): Tile {
  if (
    b.length < headerBytes ||
    b.toString("latin1", 0, 4) !== "XMT1" ||
    b[4] !== 1 ||
    b[5] !== 1 ||
    b[7] !== 1 ||
    b.readInt16LE(24) !== missing ||
    b.readUInt16LE(26) !== cmPerM
  )
    throw Error("未知格式、坐标系、空值或单位");
  const s: Spec = {
    x: b.readInt32LE(8),
    z: b.readInt32LE(12),
    w: b.readUInt16LE(16),
    d: b.readUInt16LE(18),
    q: b[6] as 1 | 5,
  };
  verifySpec(s);
  if (
    b.readUInt16LE(20) !== s.w * s.q + 1 ||
    b.readUInt16LE(22) !== s.d * s.q + 1 ||
    b.readUInt32LE(28) !== count(s) ||
    b.length !== headerBytes + count(s) * 2
  )
    throw Error("载荷尺寸与头部不符");
  if (!digest(b).equals(b.subarray(32, 64))) throw Error("块摘要不匹配");
  if (expected !== undefined) {
    verifySpec(expected);
    if (id(expected) !== id(s)) throw Error("与请求的分块位置或分辨率不一致");
  }
  const raw = new Int16Array(count(s));
  for (let i = 0; i < raw.length; i++) raw[i] = b.readInt16LE(headerBytes + i * 2);
  return { spec: s, raw };
}
export function node(t: Tile, i: number, j: number) {
  verifyTile(t);
  return readNode(t, i, j);
}
function readNode(t: Tile, i: number, j: number) {
  const s = t.spec;
  if (
    !Number.isInteger(i) ||
    !Number.isInteger(j) ||
    i < 0 ||
    j < 0 ||
    i > s.w * s.q ||
    j > s.d * s.q
  )
    throw Error("索引越界");
  const v = t.raw[j * (s.w * s.q + 1) + i];
  if (v === undefined) throw Error("块数据缺失");
  return v === missing ? null : v / cmPerM;
}
const snap = (v: number) => (Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) : v);
export function lookup(t: Tile, x: number, z: number) {
  verifyTile(t);
  if (!Number.isFinite(x) || !Number.isFinite(z)) throw Error("查询坐标无效");
  return interpolate(t, x, z);
}
function interpolate(t: Tile, x: number, z: number) {
  const s = t.spec,
    a = snap((x - s.x) * s.q),
    b = snap((z - s.z) * s.q);
  if (!Number.isFinite(a + b) || a < 0 || b < 0 || a > s.w * s.q || b > s.d * s.q)
    throw Error("查询不在块内");
  const i = Math.min(Math.floor(a), s.w * s.q - 1),
    j = Math.min(Math.floor(b), s.d * s.q - 1),
    u = a - i,
    v = b - j;
  const items: [number, number, number][] =
    u + v <= 1
      ? [
          [i, j, 1 - u - v],
          [i + 1, j, u],
          [i, j + 1, v],
        ]
      : [
          [i + 1, j + 1, u + v - 1],
          [i + 1, j, 1 - v],
          [i, j + 1, 1 - u],
        ];
  let y = 0;
  for (const [a, b, w] of items) {
    if (w < 1e-10) continue;
    const h = readNode(t, a, b);
    if (h === null) return null;
    y += w * h;
  }
  return y;
}
export function edgePoint(s: Spec, edge: Edge, m: number): Point {
  verifySpec(s);
  if (!edges.includes(edge)) throw Error("未知方向");
  const v = edge === "west" || edge === "east";
  if (!Number.isFinite(m) || m < 0 || m > (v ? s.d : s.w)) throw Error("边里程无效");
  return [s.x + (v ? (edge === "east" ? s.w : 0) : m), s.z + (v ? m : edge === "south" ? s.d : 0)];
}
export function adjacent(s: Spec, n: Spec, e: Edge) {
  if (!edges.includes(e)) throw Error("未知方向");
  const v = e === "west" || e === "east";
  const [x, z] = edgePoint(s, e, 0),
    [a, b] = edgePoint(n, opposite[e], 0);
  return x === a && z === b && (v ? s.d === n.d : s.w === n.w);
}

// 以两侧较密网格的 q 为共同分母，返回厘米分子。避免把已知的整格里程
// 加上大坐标再相减。整点只读一个端点，不让零权重的空码影响结果。
function edgeNumerator(t: Tile, edge: Edge, i: number, q: number) {
  const { spec: s, raw } = t;
  const stride = s.w * s.q + 1;
  const vertical = edge === "east" || edge === "west";
  const start = edge === "east" ? stride - 1 : edge === "south" ? s.d * s.q * stride : 0;
  const step = vertical ? stride : 1;
  const k = start + step * Math.floor((i * s.q) / q);
  const r = (i * s.q) % q;
  const a = raw[k]!;
  if (a === missing) return null;
  if (!r) return q * a;
  const b = raw[k + step]!;
  return b === missing ? null : (q - r) * a + r * b;
}

export function compareSeam(a: Tile, b: Tile, edge: Edge) {
  verifyTile(a);
  verifyTile(b);
  if (!adjacent(a.spec, b.spec, edge)) throw Error("两块没有完整共边");
  const length = edge === "east" || edge === "west" ? a.spec.d : a.spec.w;
  const q = Math.max(a.spec.q, b.spec.q),
    samples = q * length + 1;
  let missingBoth = 0,
    missingOne = 0,
    compared = 0,
    different = 0;
  let maxDifferenceM: number | null = null;
  for (let i = 0; i < samples; i++) {
    const left = edgeNumerator(a, edge, i, q),
      right = edgeNumerator(b, opposite[edge], i, q);
    if (left === null || right === null) {
      if (left === right) missingBoth++;
      else missingOne++;
      continue;
    }
    compared++;
    const delta = Math.abs(left - right);
    maxDifferenceM = Math.max(maxDifferenceM ?? 0, delta / (cmPerM * q));
    if (delta !== 0) different++;
  }
  return {
    samples,
    compared,
    missingBoth,
    missingOne,
    different,
    maxDifferenceM,
    status: different || missingOne ? "mismatch" : missingBoth ? "unknown" : "match",
  };
}
