import { onStreet, vergeHeight } from "./streets";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";
import { shores, waterLevels } from "./bamin-layout";
import { northPond } from "./lakeside";

export const lakeLevel = 13.65;
export const channels = [
  [
    [147, -481],
    [144, -512],
    [196, -526],
    [218, -519],
    [221, -490],
  ],
  [
    [140, -639],
    [132, -674],
    [151, -685],
    [156, -633],
  ],
];
export const westPool = Array.from({ length: 64 }, (_, i) => [
  -392 + 30 * Math.cos((i * Math.PI) / 32),
  -932 + 49 * Math.sin((i * Math.PI) / 32),
]);
export const poolLevel = (i: number) => (i === 0 ? lakeLevel : waterLevels[i] - 0.65 - i * 0.09);

import { crossings, profile, type Crossing } from "./crossings";
export { crossings };
export function bridgeModel(parent: T.Group, b: Crossing) {
  const { x, z, length: L, dx, dz, height } = profile(b);
  const { width: w, start: s, end: e, spans } = b;
  const at = (t: number, r = 0) => [x + t * dx + r * dz, z + t * dz - r * dx] as const;
  const foot = b.id === "Furong";
  const parts = new Map<string, T.BufferGeometry[]>();
  function add(g: T.BufferGeometry, key: string) {
    if (!parts.has(key)) parts.set(key, []);
    parts.get(key)!.push(g);
  }
  function strip(
    a: number,
    c: number,
    r: number,
    width: number,
    top: (t: number) => number,
    bottom: (t: number) => number,
    key: string,
  ) {
    const g = new T.BoxGeometry(width, 1, c - a, 1, 1, Math.max(1, Math.ceil((c - a) * 1.5)));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (a + c) / 2 + p.getZ(i),
        [px, pz] = at(t, r + p.getX(i));
      p.setXYZ(i, px, p.getY(i) > 0 ? top(t) : bottom(t), pz);
    }
    g.computeVertexNormals();
    add(g, key);
  }
  // Taper the abutments into the approach embankment, leaving the arches open.
  for (const [a, c] of [
    [0, s],
    [e, L],
  ]) {
    strip(
      a,
      c,
      0,
      w - 0.45,
      (t) => height(t) - 0.4,
      (t) => Math.min(height(t) - 0.5, lakeLevel - 0.4),
      "Stone",
    );
  }
  strip(0, L, 0, w, height, (t) => height(t) - 0.45, "Deck");
  for (let i = 0; i < spans; i++) {
    const len = (e - s) / spans,
      a = s + i * len;
    const soffit = (t: number) => {
      const f = ((t - a) / len) * 2 - 1;
      if (foot) return lakeLevel - 0.35 + 5.3 * Math.max(0, 1 - (f / 0.91) ** 2);
      return lakeLevel - 0.45 + (height(t) - lakeLevel - 0.48) * Math.max(0, 1 - (f / 0.9) ** 2);
    };
    strip(a, a + len, 0, w - 0.32, (t) => height(t) - 0.42, soffit, "Arch");
  }
  for (const side of [-1, 1]) {
    strip(
      0,
      L,
      side * (w / 2 - (foot ? 0.42 : 1)),
      foot ? 0.84 : 2,
      (t) => height(t) + 0.09 * T.MathUtils.clamp((Math.min(t, L - t) - 7) / 3, 0, 1),
      (t) => height(t) - 0.01,
      "Stone",
    );
    const r = side * (w / 2 - 0.44);
    for (const y of [0.28, 1.13])
      strip(
        s,
        e,
        r,
        0.4,
        (t) => height(t) + y,
        (t) => height(t) + y - 0.21,
        "Rail",
      );
    const count = Math.ceil((e - s) / 2.5);
    for (let j = 0; j <= count; j++) {
      const t = s + ((e - s) * j) / count;
      strip(
        t - 0.13,
        t + 0.13,
        r,
        0.31,
        (k) => height(k) + 1.17,
        (k) => height(k) + 0.11,
        "Rail",
      );
    }
    for (const t of [s, e])
      strip(
        t - 0.8,
        t + 0.8,
        side * (w / 2 - 0.8),
        1.6,
        (k) => height(k),
        () => lakeLevel - 0.6,
        "Stone",
      );
  }
  if (foot) {
    for (let t = s; t < e; t += 1.2)
      strip(
        t,
        t + 0.035,
        0,
        w - 1,
        (k) => height(k) + 0.012,
        (k) => height(k) - 0.01,
        "Joint",
      );
    for (const side of [-1, 1]) {
      for (let t = s; t <= e; t += 2.5) {
        strip(
          t - 0.24,
          t + 0.24,
          side * (w / 2 - 0.44),
          0.5,
          (k) => height(k) + 1.32,
          (k) => height(k) + 1.13,
          "Stone",
        );
        for (let j = 1; j < 5 && t < e; j++) {
          const a = t + 0.5 * j;
          strip(
            a - 0.065,
            a + 0.065,
            side * (w / 2 - 0.44),
            0.17,
            (k) => height(k) + 1,
            (k) => height(k) + 0.25,
            "Rail",
          );
        }
      }
    }
  }
  if (!foot)
    for (let t = 3; t < L - 2; t += 8)
      strip(
        t - 1.5,
        t + 1.5,
        0,
        0.13,
        (k) => height(k) + 0.022,
        (k) => height(k) + 0.012,
        "Paint",
      );
  if (b.id === "Plaza" || b.id === "Qunxian") {
    for (const side of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const t = s + ((e - s) * (j + 0.5)) / 4,
          r = side * (w / 2 - 0.44);
        strip(
          t - 0.075,
          t + 0.075,
          r,
          0.15,
          (k) => height(k) + 4.55,
          (k) => height(k) + 1.1,
          "Rail",
        );
        strip(
          t - 0.23,
          t + 0.23,
          r,
          0.42,
          (k) => height(k) + 5,
          (k) => height(k) + 4.52,
          "Rail",
        );
      }
  }
  const colors: Record<string, string> = {
    Deck: foot ? "dbd2bf" : "737978",
    Joint: "aba295",
    Arch: "c2bdae",
    Stone: "ded8c9",
    Rail: "eee7d8",
    Paint: "fff9db",
  };
  for (const [key, pieces] of parts) {
    const m = new T.Mesh(
      mergeGeometries(pieces),
      new T.MeshStandardMaterial({ name: colors[key], color: "#" + colors[key] }),
    );
    m.name = "Bridge" + key + b.id;
    m.receiveShadow = true;
    parent.add(m);
  }
}

export function buildBanks(model: T.Group, ground: T.BufferGeometry) {
  const lake = model.getObjectByName("XA03_Lake") as T.Mesh;
  if (!lake) return;
  const p = lake.geometry.attributes.position;
  const main = Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getZ(i)]);
  lake.position.y = lakeLevel - p.getY(0);
  // Follow the exterior only. Interior closing edges would dam the channels.
  const cut = main.findIndex(([x, z]) => x === 144 && z === -481);
  if (cut >= 0) {
    const garden = shores[0],
      neck = garden.findIndex(([x, z]) => x === 138 && z === -671);
    main.splice(
      cut + 1,
      1,
      [144, -512],
      ...northPond.slice(1, 7),
      [140, -639],
      [132, -671],
      ...garden.slice(neck + 1),
      ...garden.slice(0, neck),
      [154, -679],
      [156, -633],
      ...northPond.slice(9, 14),
      [221, -490],
    );
  }
  if (cut >= 0) {
    const shape = new T.Shape(main.map(([x, z]) => new T.Vector2(x, -z)));
    lake.geometry = new T.ShapeGeometry(shape).rotateX(-Math.PI / 2);
    lake.position.y = lakeLevel;
    lake.userData.connected = true;
    // Roads that meet the reservoir must not leave a crosswise strip of paving.
    const rim = model.getObjectByName("XA03_Lake001") as T.Mesh;
    const pos = rim.geometry.attributes.position,
      index = rim.geometry.index!;
    const keep: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const face = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (face.every((k) => pos.getZ(k) < -475)) continue;
      keep.push(...face);
    }
    rim.geometry.setIndex(keep);
  }
  const polygons = [main, ...shores.slice(1), westPool];
  const levels = [lakeLevel, ...shores.slice(1).map((_, i) => poolLevel(i + 1)), 20.1];
  if (cut < 0)
    for (const [k, ring] of channels.entries()) {
      const shape = new T.Shape(ring.map(([x, z]) => new T.Vector2(x, -z)));
      const m = new T.Mesh(
        new T.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, lakeLevel + 0.002, 0),
        new T.MeshStandardMaterial({ name: "51baba", color: 0x338c9e }),
      );
      m.name = "Channel" + k;
      model.add(m);
    }
  const g = ground.attributes.position;
  const blades: number[] = [],
    tones: number[] = [];
  let seed = 824;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const banks: number[] = [],
    stone: number[] = [];

  for (const [i, ring] of polygons.entries()) {
    const level = levels[i];
    const minX = Math.min(...ring.map((p) => p[0])) - 8,
      maxX = Math.max(...ring.map((p) => p[0])) + 8;
    const minZ = Math.min(...ring.map((p) => p[1])) - 8,
      maxZ = Math.max(...ring.map((p) => p[1])) + 8;
    for (let j = 0; j < g.count; j++) {
      const x = g.getX(j),
        z = g.getZ(j);
      if (x < minX || x > maxX || z < minZ || z > maxZ) continue;
      let wet = false,
        dist = Infinity;
      for (let k = 0; k < ring.length; k++) {
        const [a, b] = ring[k],
          [c, d] = ring[(k + 1) % ring.length];
        if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) wet = !wet;
        const u = c - a,
          v = d - b,
          t = T.MathUtils.clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1);
        dist = Math.min(dist, (x - a - u * t) ** 2 + (z - b - v * t) ** 2);
      }
      if (wet || dist < 51) g.setY(j, Math.min(g.getY(j), level - 0.45));
    }
    const path = new T.Shape(ring.map(([x, z]) => new T.Vector2(x, z)));
    const sign = T.ShapeUtils.isClockWise(path.getPoints()) ? -1 : 1;
    const points: number[][] = [];
    for (let k = 0; k < ring.length; k++) {
      const [a, b] = ring[k],
        [c, d] = ring[(k + 1) % ring.length];
      const count = Math.ceil(Math.hypot(c - a, d - b) / 2);
      for (let n = 0; n < count; n++)
        points.push([a + ((c - a) * n) / count, b + ((d - b) * n) / count]);
    }
    const profiles = points.map(([x, z], k) => {
      const [a, b] = points[(k + points.length - 1) % points.length],
        [c, d] = points[(k + 1) % points.length];
      const len = Math.hypot(c - a, d - b),
        nx = (sign * (d - b)) / len,
        nz = (sign * (a - c)) / len;
      const hard =
        i === 0 &&
        ((z > -80 && x > -212) || (x > 116 && x < 182 && z > -205) || (x > 194 && z > -188));
      return [0, hard ? 0.18 : 1.4, 4.2, 8.5, 15].map((r, n) => {
        const px = x + nx * r,
          pz = z + nz * r,
          land = elevation(px, pz) - 0.065;
        const h =
          n === 0
            ? level - 0.08
            : n === 1
              ? level + Math.min(land - level, hard ? 1.1 : 0.22)
              : n === 2
                ? level + (land - level) * 0.45
                : n === 3
                  ? level + (land - level) * 0.88
                  : land;
        return [px, n > 0 ? vergeHeight(px, pz, h) : h, pz];
      });
    });
    for (let k = 0; k < points.length; k++) {
      const a = profiles[k],
        b = profiles[(k + 1) % points.length];
      if (
        i === 0 &&
        a[0][2] > -477 &&
        Math.hypot(a[1][0] - a[0][0], a[1][2] - a[0][2]) > 1 &&
        Math.sin(k * 0.23) + Math.sin(k * 0.061) > 0 &&
        !onStreet(a[0][0], a[0][2], 3)
      ) {
        for (let j = 0; j < 24; j++) {
          const t = random(),
            f = 0.36 + 0.45 * random();
          const [x, y, z] = a[0].map(
            (v, d) => (1 - t) * (v + (a[1][d] - v) * f) + t * (b[0][d] + (b[1][d] - b[0][d]) * f),
          );
          const h = 0.26 + 0.55 * random(),
            angle = random() * 6.283;
          for (let n = 0; n < 4; n++) {
            const dx = Math.sin(angle + n * 1.57),
              dz = Math.cos(angle + n * 1.57);
            blades.push(
              x - 0.025 * dz,
              y - 0.08,
              z + 0.025 * dx,
              x + 0.025 * dz,
              y - 0.08,
              z - 0.025 * dx,
              x + dx * 0.24,
              y + h * (0.65 + 0.35 * random()),
              z + dz * 0.24,
            );
            tones.push(0.026, 0.067, 0.014, 0.05, 0.095, 0.017, 0.19, 0.32, 0.061);
          }
        }
      }
      for (let n = 0; n < 4; n++) {
        const dest =
          n === 0 && i === 0 && Math.hypot(a[1][0] - a[0][0], a[1][2] - a[0][2]) < 0.5
            ? stone
            : banks;
        dest.push(...a[n], ...a[n + 1], ...b[n], ...b[n], ...a[n + 1], ...b[n + 1]);
      }
    }
  }
  if (blades.length) {
    const reeds = new T.BufferGeometry();
    reeds.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
    reeds.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
    const fringe = new T.Mesh(
      reeds,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    fringe.userData.visualProxy = true;
    fringe.name = "ShoreSedges";
    model.add(fringe);
  }
  ground.computeVertexNormals();
  for (const [name, list, color] of [
    ["GradedBanks", banks, 0x92b778],
    ["LakeRevetment", stone, 0xb9ae98],
  ] as const) {
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(list, 3));
    geom.computeVertexNormals();
    const mesh = new T.Mesh(geom, new T.MeshStandardMaterial({ color, side: T.DoubleSide }));
    mesh.name = name;
    mesh.material.name = name === "GradedBanks" ? "bfd593" : "d1c4aa";
    mesh.receiveShadow = true;
    model.add(mesh);
  }
}
