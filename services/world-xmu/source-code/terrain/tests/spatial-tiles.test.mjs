import { expect, test } from "bun:test";
import {
  plan,
  make,
  node,
  lookup,
  encode,
  decode,
  edges,
  edgePoint,
  adjacent,
  opposite,
  compareSeam,
  missing,
  id,
} from "../spatial/ground-tiles.ts";

const box = { x: 0, z: 0, w: 128, d: 128 };
const square = (a) => [
  [a, a],
  [a + 32, a],
  [a + 32, a + 32],
  [a, a + 32],
];

test("缺坐标不能隐式落到原点，空高度仍可与零高度区分", () => {
  const a = make({ x: 0, z: 0, w: 1, d: 1, q: 1 }, (x, z) => (x + z ? null : 0));
  expect(lookup(a, 0, 0)).toBe(0);
  expect(lookup(a, 1, 0)).toBeNull();
  for (const v of [undefined, null, "", "0", false, [], NaN, Infinity]) {
    expect(() => lookup(a, v, 0)).toThrow();
    expect(() => lookup(a, 0, v)).toThrow();
  }
});

test("截短或错型的块不能只凭剩余边点报告接缝一致", () => {
  const a = make({ x: 0, z: 0, w: 1, d: 1, q: 1 }, () => 1);
  const spec = { ...a.spec, x: 1 };
  const b = make(spec, () => 1);
  expect(compareSeam(a, b, "east").status).toBe("match");
  for (const invalid of [
    { spec, raw: b.raw.subarray(0, 3) },
    { spec, raw: new Int16Array(5) },
    { spec, raw: new Float64Array(4).fill(NaN) },
    { spec, raw: [100, 100, 100, 100] },
    { spec: { ...spec, q: 2 }, raw: new Int16Array(9).fill(100) },
  ]) {
    expect(() => node(invalid, 0, 0)).toThrow();
    expect(() => lookup(invalid, 1, 0)).toThrow();
    expect(() => compareSeam(a, invalid, "east")).toThrow();
    expect(() => compareSeam(invalid, a, "west")).toThrow();
  }
  expect(() => decode(encode(b), { ...spec, q: "1" })).toThrow();
  expect(() => adjacent(a.spec, { ...spec, q: 0 }, "east")).toThrow();
});

test("缺少选区、顶点或单轴坐标时不可按全部普通或全部精细计费", () => {
  const ring = square(0);
  delete ring[0][1];
  for (const invalid of [new Array(1), [new Array(3)], [ring]]) {
    expect(() => plan(box, 8, invalid)).toThrow();
  }
});

test("小数顶点组成的斜边擦角不多计一块，反转和跨零平移后也一致", () => {
  // 以分米计，两端相对块角的向量是 (1,-1) 和 (-13,13)，叉积恰好为零。
  for (const [x, z] of [
    [0, 0],
    [-2352, -1312],
    [-8, -8],
    [985, 550],
  ]) {
    for (const shift of [-0.00001, 0, 0.00001]) {
      const ring = [
        [x, z],
        [x + 8.1 + shift, z + 7.9 + shift],
        [x + 6.7 + shift, z + 9.3 + shift],
      ];
      for (const shape of [ring, [...ring].reverse()]) {
        const { specs, summary } = plan({ x, z, w: 16, d: 16 }, 8, [shape]);
        expect(specs[3].q).toBe(shift > 0 ? 5 : 1);
        expect(summary.fineAreaM2).toBe(shift > 0 ? 256 : 192);
      }
    }
  }
});

test("整域容量按实际边长含尾块计算", () => {
  for (const [w, d] of [
    [4096, 2176],
    [3900, 1835],
  ])
    for (const s of [16, 32])
      for (const q of [1, 5]) {
        const { summary: r } = plan({ x: 0, z: 0, w, d }, s, q === 5 ? "all" : []);
        const nx = Math.ceil(w / s),
          nz = Math.ceil(d / s);
        expect(r.tiles).toBe(nx * nz);
        expect(r.uniqueNodes).toBe((w * q + 1) * (d * q + 1));
        expect(r.storedNodes).toBe((w * q + nx) * (d * q + nz));
        expect(r.independentBytes.int16cm).toBe(2 * r.storedNodes + 64 * nx * nz);
        expect(r.independentBytes.float32).toBe(4 * r.storedNodes + 64 * nx * nz);
      }
});

test("同面积圈选随块界变化，重复圈选不重复计入", () => {
  for (const s of [16, 32])
    for (const offset of [0, 0.5, 1, 32]) {
      const ring = square(offset);
      const { summary: r } = plan(box, s, [ring]);
      expect(r.fineTiles).toBe((32 / s + (offset % 32 === 0 ? 0 : 1)) ** 2);
      expect(r.fineAreaM2).toBe(r.fineTiles * s * s);
      expect(plan(box, s, [ring, [...ring].reverse()]).summary).toEqual(r);
      expect(plan(box, s, [[...ring].reverse()]).summary).toEqual(r);
      const extra = 2 * ((5 * s + 1) ** 2 - (s + 1) ** 2) * r.fineTiles;
      expect(r.independentBytes.int16cm - plan(box, s).summary.independentBytes.int16cm).toBe(
        extra,
      );
    }
});

test("斜边只接触一个角时不细分，网格横跨坐标零点", () => {
  const b = { x: -8, z: -8, w: 16, d: 16 };
  const p = plan(b, 8, [
    [
      [-8, -8],
      [8, -8],
      [-8, 8],
    ],
  ]);
  expect(p.specs.map((s) => s.q)).toEqual([5, 5, 5, 1]);
  expect(
    plan(b, 8, [
      [
        [-8, -8],
        [8, -8],
        [-8, 8],
      ],
      [
        [0, 0],
        [2, 0],
        [0, 2],
      ],
    ]).summary.fineTiles,
  ).toBe(4);
});

test("混合边角和不完整尾块由整数索引集合独立复算", () => {
  const b = { x: -7, z: -9, w: 31, d: 27 };
  const areas = [
    [
      [1, -8],
      [14, 4],
      [-4, 6],
    ],
    [
      [16, 1],
      [23, 1],
      [23, 16],
      [16, 16],
    ],
  ];
  for (const side of [4, 8, 16, 32]) {
    const { specs, summary: r } = plan(b, side, areas);
    const nodes = new Set();
    let stored = 0;
    for (const s of specs)
      for (let j = 0; j <= s.d * s.q; j++)
        for (let i = 0; i <= s.w * s.q; i++) {
          nodes.add([s.x * 5 + (i * 5) / s.q, s.z * 5 + (j * 5) / s.q].join("/"));
          stored++;
        }
    expect(r.uniqueNodes).toBe(nodes.size);
    expect(r.storedNodes).toBe(stored);
    expect(r.repeatedNodes).toBe(stored - nodes.size);
  }
});

test("拒绝自交、凹形、重复首点、越界或退化选区", () => {
  for (const ring of [
    [
      [0, 0],
      [8, 8],
      [8, 0],
      [0, 8],
    ],
    [
      [0, 0],
      [8, 0],
      [2, 2],
      [0, 8],
    ],
    [...square(1), [1, 1]],
    square(-1),
    [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
  ])
    expect(() => plan(box, 8, [ring])).toThrow();
  expect(() => plan(box, 0)).toThrow();
  expect(() => plan(box, 33)).toThrow();
});

test("厘米编码的往返、空码和版式约束", () => {
  for (const q of [1, 5])
    for (const [w, d] of [
      [1, 1],
      [16, 16],
      [32, 32],
      [7, 11],
    ]) {
      const a = { x: -8, z: -24, w, d, q };
      const c = encode(make(a, () => null));
      expect(c.byteLength).toBe(64 + 2 * (w * q + 1) * (d * q + 1));
      const b = decode(c, a);
      expect(b.raw.every((k) => k === missing)).toBe(true);
      for (const [x, z] of [
        [a.x, a.z],
        [a.x + w, a.z + d],
        [a.x + w / 2, a.z + d / 2],
      ])
        expect(lookup(b, x, z)).toBeNull();
      const alternate = { ...a, q: q === 1 ? 5 : 1 };
      expect(id(a)).not.toBe(id(alternate));
      for (const check of [
        () => decode(c, { ...a, x: a.x + 1 }),
        () => decode(c, alternate),
        () => decode(c.subarray(0, c.length - 1)),
        () => node(b, -1, 0),
        () => lookup(b, a.x + w + 1, a.z + d),
        () => make(a, () => NaN),
        () => make(a, () => -327.68),
        () => make(a, () => 327.68),
        () => make({ ...a, q: 2 }, () => null),
      ])
        expect(check).toThrow();
      for (const at of [0, 8, 20, 35, c.length - 1]) {
        const copy = Buffer.from(c);
        copy[at] ^= 1;
        expect(() => decode(copy)).toThrow();
      }
    }
});

test("厘米舍入与越界检查在零点两侧一致", () => {
  const a = { x: 0, z: 0, w: 1, d: 1, q: 1 };
  const v = decode(encode(make(a, (x, z) => [0.014, -0.016, -327.67, 327.67][x + z * 2])), a);
  expect(Array.from(v.raw)).toEqual([1, -2, -32767, 32767]);
  expect(node(v, 0, 0)).toBe(0.01);
  expect(node(v, 1, 1)).toBe(327.67);
});

test("四个方向的共边可逆，细块对粗块按同一坐标取样", () => {
  const a = { x: -7, z: -11, w: 7, d: 11, q: 1 };
  const h = (x, z) => (5 * x + 10 * z) / 100;
  const t = make(a, h);
  for (const e of edges) {
    const b = { ...a, q: 5 };
    if (e === "west") b.x -= a.w;
    if (e === "east") b.x += a.w;
    if (e === "north") b.z -= a.d;
    if (e === "south") b.z += a.d;
    const u = make(b, h);
    expect(adjacent(a, b, e)).toBe(true);
    expect(adjacent(a, b, opposite[e])).toBe(false);
    const r = compareSeam(t, u, e);
    expect(r.status).toBe("match");
    expect(r.compared).toBe((e === "north" || e === "south" ? a.w : a.d) * 5 + 1);
    expect(compareSeam(u, t, opposite[e])).toEqual(r);
    expect(() => compareSeam(t, u, opposite[e])).toThrow();
    expect(edgePoint(a, e, 1)).toEqual(edgePoint(b, opposite[e], 1));
  }
});

test("混合分辨率的共边精确比较厘米分子，合法远偏移不放大尾差", () => {
  // 极值合成压力用例，不对应场景坡度。粗边每 0.2 米恰升 12000 个厘米码。
  for (const offset of [-999990, 0, 999990])
    for (const e of edges) {
      const a = { x: offset, z: offset, w: 1, d: 1, q: 1 };
      const b = { ...a, q: 5 };
      if (e === "east") b.x++;
      if (e === "west") b.x--;
      if (e === "south") b.z++;
      if (e === "north") b.z--;
      const y = (x, z) => 600 * ((e === "east" || e === "west" ? z : x) - offset) - 300;
      const first = make(a, y),
        second = make(b, y);
      const result = compareSeam(first, second, e);
      expect(result).toMatchObject({ status: "match", samples: 6, compared: 6, maxDifferenceM: 0 });
      expect(compareSeam(second, first, opposite[e])).toEqual(result);
    }
});

test("粗块在细分点的有理数高度不能先取整，空端点仅影响有权重的区间", () => {
  const a = make({ x: 0, z: 0, w: 1, d: 1, q: 1 }, (x, z) => z / 100);
  const b = make({ x: 1, z: 0, w: 1, d: 1, q: 5 }, (x, z) => z / 100);
  expect(compareSeam(a, b, "east")).toMatchObject({
    status: "mismatch",
    different: 4,
    compared: 6,
    maxDifferenceM: 0.004,
  });
  a.raw[1] = missing;
  const check = compareSeam(a, b, "east");
  expect(check).toMatchObject({ missingOne: 5, compared: 1, maxDifferenceM: 0, different: 0 });
  expect(compareSeam(b, a, "west")).toEqual(check);
});

test("两端相同仍须检查中间缺值、实际高度差和两侧都缺测", () => {
  const a = make({ x: 0, z: 0, w: 1, d: 1, q: 1 }, () => null);
  const b = make({ x: 1, z: 0, w: 1, d: 1, q: 5 }, () => null);
  const check = () => compareSeam(a, b, "east");
  expect(check()).toMatchObject({ status: "unknown", missingBoth: 6, maxDifferenceM: null });
  a.raw[1] = a.raw[3] = 0;
  for (let j = 0; j <= 5; j++) b.raw[j * 6] = 0;
  expect(check()).toMatchObject({ status: "match", compared: 6, maxDifferenceM: 0 });
  b.raw[12] = missing;
  expect(check()).toMatchObject({ status: "mismatch", missingOne: 1, compared: 5 });
  expect(lookup(b, 1, 0.3)).toBeNull();
  expect(lookup(b, 1, 0.2)).toBe(0);
  b.raw[12] = 1;
  expect(check()).toMatchObject({ status: "mismatch", different: 1, maxDifferenceM: 0.01 });
});
