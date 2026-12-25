import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function lakeRoad(x: number) {
  return x < -39.5 ? -11 - ((x + 39.5) * 11) / 141.5 : -11 + ((x + 39.5) * 14) / 309.5;
}
export function squareFootprint(x: number, z: number) {
  return (
    (x >= -181 && x <= 16 && z >= -47 && z < lakeRoad(x) - 6) ||
    (x >= -104 && x <= -53 && z > lakeRoad(x) + 6 && z <= 23) ||
    (x > 105 && x < 146 && z > 25 && z < 139 && Math.abs(x - (130 - 0.095 * (z + 3))) < 14) ||
    (x > 70 && x < 204 && z > -24 && z < lakeRoad(x) - 6)
  );
}
export function dewangSquare(model: T.Group) {
  const stone: T.BufferGeometry[] = [],
    trim: T.BufferGeometry[] = [],
    grass: T.BufferGeometry[] = [];
  const slab = (
    list: T.BufferGeometry[],
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    h = 0.26,
    yaw = 0,
  ) => list.push(new T.BoxGeometry(w, h, d).rotateY(yaw).translate(x, y - h / 2, z));
  // Follow the actual interpolated shore. The two edges are deliberately
  // independent so the square narrows at the western bend.
  const lake = model.getObjectByName("XA03_Lake") as T.Mesh;
  if (!lake) return;
  const p = lake.geometry.attributes.position;
  function shoreline(x: number) {
    let z = -Infinity;
    for (let i = 0; i < p.count; i++) {
      const j = (i + 1) % p.count,
        a = p.getX(i),
        b = p.getX(j);
      if (a > x === b > x) continue;
      z = Math.max(z, p.getZ(i) + ((p.getZ(j) - p.getZ(i)) * (x - a)) / (b - a));
    }
    return z;
  }
  const cx = -78,
    cz = shoreline(cx) + 2.6;
  const surface: number[] = [];
  function strip(
    x: number,
    u: number,
    near: (x: number) => number,
    far: (x: number) => number,
    y: (x: number, z: number) => number,
  ) {
    const pt = (x: number, z: number) => [x, y(x, z), z];
    const a = pt(x, near(x)),
      b = pt(x, far(x)),
      c = pt(u, near(u)),
      d = pt(u, far(u));
    surface.push(...a, ...b, ...c, ...c, ...b, ...d);
  }
  // Lower fan, three concentric risers and a continuous upper apron.
  const base = 15.205,
    top = 15.685;
  const height = (x: number, z: number) => {
    const side = T.MathUtils.clamp((Math.hypot(x - cx, Math.max(0, z - cz)) - 12) / 5, 0, 1);
    const t = T.MathUtils.clamp((z - shoreline(x) - 2) / (lakeRoad(x) - shoreline(x) - 10), 0, 1);
    return base + (top - base) * Math.min(0.98, t * side);
  };
  for (let x = -181; x < 16; x++) {
    const at = (i: number) => (t: number) =>
      T.MathUtils.lerp(shoreline(t) + 0.84, lakeRoad(t) - 6.99, i / 32);
    for (let i = 0; i < 32; i++) strip(x, x + 1, at(i), at(i + 1), height);
  }
  for (let x = -104; x < -53; x++) {
    strip(
      x,
      x + 1,
      (t) => lakeRoad(t) + 7,
      (t) => 22 + 0.075 * (-78 - t),
      (_, z) => top - 0.4 * T.MathUtils.clamp((z - 1) / 18, 0, 1),
    );
  }
  for (let x = 70; x < 204; x++) {
    strip(
      x,
      x + 1,
      (t) => lakeRoad(t) - 16,
      (t) => lakeRoad(t) - 7,
      () => 15.62,
    );
  }
  const paving = new T.BufferGeometry();

  const deck = new T.Mesh(
    paving,
    new T.MeshStandardMaterial({ name: "eee5ce", color: 0xeee5ce, side: T.DoubleSide }),
  );
  deck.name = "DewangPaving";
  deck.receiveShadow = true;
  model.add(deck);
  // Arc strips follow the radial nosings, terminating at the sidewalk.
  const arc = (r: number, end: number, y: number, accent = false) => {
    const pos: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i * Math.PI) / 96;
      const x = cx + Math.cos(a) * r,
        z = cz + Math.sin(a) * r;
      const outer = end;
      const u = cx + Math.cos(a) * outer,
        v = cz + Math.sin(a) * outer;
      pos.push(x, y - 0.56, z, x, y, z, u, y, v);
      if (i) {
        const j = i * 3;
        idx.push(j - 3, j - 2, j, j, j - 2, j + 1, j - 2, j - 1, j + 1, j + 1, j - 1, j + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        name: accent ? "" : "eee5ce",
        color: accent ? 0x776e63 : 0xe7ddce,
        side: T.DoubleSide,
      }),
    );
    m.name = accent ? "DewangInlay" : "DewangTerrace";
    m.receiveShadow = true;
    m.userData.visualProxy = accent;
    model.add(m);
  };
  for (let i = 0; i < 3; i++) {
    const r = 11 + i * 1.25,
      y = base + 0.16 * (i + 1);
    arc(r, i === 2 ? 16 : r + 1.25, y);
    arc(r, r + 0.11, y + 0.008, true);
  }
  for (const r of [5, 9]) arc(r, r + 0.19, base + 0.01, true);
  for (let x = -94; x < -62; x += 0.5) {
    const z = (t: number) => cz + Math.sqrt(Math.max(0, 16 ** 2 - (t - cx) ** 2));
    strip(
      x,
      x + 0.5,
      z,
      (t) => lakeRoad(t) - 7,
      () => top,
    );
  }
  paving.setAttribute("position", new T.Float32BufferAttribute(surface, 3));
  paving.computeVertexNormals();
  // Paired planting strips along the two flanks.
  for (const x of [-142, -116, -40, -16]) {
    const yaw = x < -40 ? 0.077 : -0.045;
    const z = lakeRoad(x) - 12.3;
    slab(trim, x, z, 21, 3.5, 15.86, 0.55, yaw);
    slab(grass, x, z, 20.4, 2.95, 15.91, 0.12, yaw);
  }
  const trunks: T.BufferGeometry[] = [],
    fronds: number[] = [],
    shades: number[] = [];
  for (const x of [-150, -143, -136, -123, -116, -109, -47, -40, -33, -23, -16, -9]) {
    const z = lakeRoad(x) - 12.3,
      h = 7 + 0.7 * Math.sin(x);
    trunks.push(new T.CylinderGeometry(0.15, 0.235, h, 9).translate(x, 15.9 + h / 2, z));
    for (let k = 0; k < 20; k++) {
      const a = k * 2.4 + x,
        dx = Math.cos(a),
        dz = Math.sin(a);
      const len = 2.2 + (k % 5) * 0.37,
        rise = 3.6 - k * 0.28;
      const point = (t: number, w: number) => [
        x + dx * t * len - w * dz,
        15.9 + h + 3 * t * (1 - t) + rise * t * 0.6 - Math.abs(w) * 0.55,
        z + dz * t * len + w * dx,
      ];
      for (let j = 0; j < 20; j++)
        for (const side of [-1, 1]) {
          const t = j / 20,
            w = side * 0.52 * Math.sin(Math.PI * (t + 0.02)) ** 0.65;
          fronds.push(...point(t, 0), ...point(t + 0.06, 0), ...point(t + 0.1, w));
          const hue = 0.75 + 0.24 * Math.cos(k);
          shades.push(0.04, 0.105, 0.017, 0.08, 0.18, 0.024, 0.19 * hue, 0.33 * hue, 0.055);
        }
    }
  }
  const palm = new T.Mesh(
    mergeGeometries(trunks),
    new T.MeshStandardMaterial({ name: "73583e", color: 0x836046 }),
  );
  const crown = new T.BufferGeometry();
  crown.setAttribute("position", new T.Float32BufferAttribute(fronds, 3));
  crown.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  const foliage = new T.Mesh(
    crown,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  for (const part of [palm, foliage]) {
    part.name = "DewangPalms";
    part.castShadow = true;
    part.userData.visualProxy = true;
    model.add(part);
  }
  // Leave the central fan open. Low flowering shrubs line the water on either side.
  const shrubs = [],
    flowers = [];
  const transform = new T.Matrix4();
  for (let i = 0; i < 150; i++) {
    const x = -174 + i * 1.19;
    if (Math.abs(x - cx) < 20 || i % 21 < 3) continue;
    const z = shoreline(x) + 1.92;
    const h = 0.48 + 0.1 * Math.sin(i * 12);
    shrubs.push(
      transform
        .makeScale(0.83, h, 0.61)
        .setPosition(x, base + 0.32, z)
        .clone(),
    );
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + i;
      flowers.push(
        transform
          .makeScale(0.12, 0.11, 0.12)
          .setPosition(
            x + 0.57 * Math.sin(a),
            base + 0.29 + h - 0.07 * Math.cos(a),
            z + 0.38 * Math.cos(a),
          )
          .clone(),
      );
    }
  }
  for (const [matrices, color] of [
    [shrubs, 0x315525],
    [flowers, 0xc44263],
  ] as const) {
    const row = new T.InstancedMesh(
      new T.IcosahedronGeometry(1, matrices === shrubs ? 1 : 0),
      new T.MeshStandardMaterial({ color }),
      matrices.length,
    );
    matrices.forEach((m, i) => row.setMatrixAt(i, m));
    row.name = "DewangBorder";
    row.userData.visualProxy = true;
    row.castShadow = matrices === shrubs;
    model.add(row);
  }
  // College courts stop at the raised sidewalk, retaining the central road.
  for (let z = 25; z < 138; z += 2) {
    for (const side of [-1, 1]) {
      const x = 130 - ((z + 3) * 16) / 169 + side * 10;
      slab(stone, x, z, 6.05, 2.05, 15.54, 0.73, -0.094);
    }
  }
  for (const z of [37, 48, 59, 70, 99, 110, 121, 132])
    for (const side of [-1, 1]) {
      const x = 130 - ((z + 3) * 16) / 169 + side * 9.1;
      slab(trim, x, z, 2.4, 2.4, 15.66, 0.17, -0.094);
      slab(grass, x, z, 2.05, 2.05, 15.69, 0.12, -0.094);
    }
  for (const [list, name, color] of [
    [stone, "CollegeCourts", "eee5ce"],
    [trim, "DewangBeds", "d1c4aa"],
    [grass, "DewangPlanting", "bfd593"],
  ] as const) {
    const m = new T.Mesh(
      mergeGeometries(list),
      new T.MeshStandardMaterial({ name: color, color: "#" + color }),
    );
    m.name = name;
    m.receiveShadow = true;
    model.add(m);
  }
}
