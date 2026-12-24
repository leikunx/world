import * as T from "three";
import { drape } from "./terrain";

// Scene metres. The promenade follows the landward side of XA03's east bank.
export const shoreRoute = [
  [270, -204],
  [265, -228],
  [255, -261],
  [254, -290],
  [270, -297],
  [302, -302],
  [328, -311],
  [333, -328],
  [334, -357],
  [335, -366],
  [344, -378],
  [345, -412],
  [342, -428],
];
const links = [
  shoreRoute,
  [
    [255, -261],
    [295, -255],
    [332, -254],
    [358, -254],
    [358, -260],
  ],
  [
    [333, -328],
    [338, -329],
  ],
  [
    [344, -378],
    [350, -378],
  ],
];

// East lobe traced from z19 tiles 435204–435206, 251267–251269.
const bank = [
  [159, -431.5],
  [147, -456],
  [144, -481],
  [186, -487],
  [227, -493],
  [248, -489],
  [269, -476],
  [286, -454],
  [305, -431.5],
  [316, -415],
  [326, -389],
  [330, -369],
  [327, -346],
  [321, -326],
  [309, -316],
  [279, -308],
  [230.5, -299],
];
export function eastBank(model: T.Group) {
  const lake = model.getObjectByName("XA03_Lake") as T.Mesh;
  const p = lake.geometry.attributes.position;
  const outline = Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getZ(i)]);
  if (outline[12][0] !== 112.5 || outline[15][0] !== 230.5) throw Error("Unexpected XA03 outline");
  outline.splice(12, 4, ...bank);
  // The student plaza projects over the lake. Wrap the bank behind its deck.
  outline.splice(
    9,
    1,
    [124, -153],
    [125, -170],
    [131, -185],
    [143, -194],
    [157, -195],
    [170, -187],
    [177, -174],
    [180, -162],
  );
  // The club occupies a peninsula. Keep the straight plaza frontage and
  // bridge tie-ins, then trace the inlets on either side of the club.
  const curve = (points: number[][]) =>
    new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)))
      .getSpacedPoints(
        Math.ceil(
          points.reduce(
            (d, [x, z], i) => (i ? d + Math.hypot(x - points[i - 1][0], z - points[i - 1][1]) : 0),
            0,
          ) / 4,
        ),
      )
      .map((p) => [p.x, p.z]);
  outline.splice(
    0,
    7,
    ...curve([
      [-239, -166],
      [-232, -178],
      [-221, -183],
      [-207, -181],
      [-193, -170],
      [-179, -163],
      [-163, -163],
      [-148, -169],
      [-130, -168],
      [-115, -161],
      [-95, -162],
      [-78, -158],
      [-61, -149],
      [-46, -147],
      [-25, -153],
      [-9, -151],
      [7, -154],
      [17, -150],
      [25, -133],
      [33, -111],
      [43.5, -97.5],
    ]),
  );
  outline.splice(
    -4,
    4,
    ...curve([
      [9, -46],
      [-31, -44],
      [-72, -42],
      [-112, -38],
      [-154, -31],
      [-193, -21],
      [-215, -16],
      [-232, -19],
      [-244, -28],
      [-239, -39],
      [-219, -49],
      [-214, -64],
      [-216, -83],
      [-213, -103],
      [-216, -123],
      [-215, -141],
      [-230, -149],
      [-239, -158],
    ]),
  );
  const shape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)));
  lake.geometry = new T.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, 0.06, 0);
  const rim = model.getObjectByName("XA03_Lake001") as T.Mesh;
  rim.geometry = shorePaving(outline);
}

// Intersect the two offset edges at each bend. Adjacent slabs share their
// entire end edge, including the closing segment of the loop.
export function shorePaving(outline: number[][]) {
  const points: number[] = [],
    indices: number[] = [];
  const normals = outline.map(([x, z], i) => {
    const [u, v] = outline[(i + 1) % outline.length];
    return new T.Vector2(v - z, x - u).normalize();
  });
  for (let i = 0; i < outline.length; i++) {
    const [x, z] = outline[i];
    const offset = normals[i]
      .clone()
      .add(normals[(i + outline.length - 1) % outline.length])
      .normalize();
    offset.multiplyScalar(1.5 / Math.max(0.4, offset.dot(normals[i])));
    for (const side of [1, -1]) points.push(x + side * offset.x, 0.18, z + side * offset.y);
    const a = 2 * i,
      b = 2 * ((i + 1) % outline.length);
    indices.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Follow the eastern and southern shore opposite the music stage.
// Shared plank edges follow the bends without leaving gaps in the walking surface.
export const timberRoute = [
  [255, -187.5],
  [242, -114],
  [198, -83.5],
  [200, -58],
  [154.5, -47.5],
  [97.5, -61],
  [55, -83.5],
];
function timberWalk(model: T.Group) {
  const rim = model.getObjectByName("XA03_Lake001") as T.Mesh;
  if (!rim) return;
  const p = rim.geometry.attributes.position;
  const edges = timberRoute.map(([x, z]) => {
    for (let j = 0; j < p.count; j += 2) {
      const a = new T.Vector3().fromBufferAttribute(p, j);
      const b = new T.Vector3().fromBufferAttribute(p, j + 1);
      if (Math.hypot((a.x + b.x) / 2 - x, (a.z + b.z) / 2 - z) < 0.01) return [a, b];
    }
    return [];
  });
  if (edges.some((e) => !e.length)) return;
  // Turn inland before the abutment and meet the level south approach.
  const section = (x: number, z: number, dx: number, dz: number) => [
    new T.Vector3(x + dx, 0, z + dz),
    new T.Vector3(x - dx, 0, z - dz),
  ];
  const end = edges[edges.length - 1];
  const sign = end[0].z > end[1].z ? 1 : -1;
  edges.pop();
  edges.push(
    section(73, -72, -0.58 * sign, 1.38 * sign),
    section(65, -71, 0.98 * sign, 1.14 * sign),
    section(62, -62, 1.5 * sign, 0),
    section(62, -45, 1.5 * sign, 0),
    section(60, -37, 1.1 * sign, 1.05 * sign),
    section(55.8, -35, 0, 1.5 * sign),
  );
  const y = rim.position.y + 0.29;
  const verts: number[] = [],
    colors: number[] = [];
  function quad(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, color: number) {
    const shade = new T.Color(color);
    for (const v of [a, b, c, a, c, d]) {
      verts.push(v.x, v.y, v.z);
      colors.push(shade.r, shade.g, shade.b);
    }
  }
  const supports: T.Matrix4[] = [];
  for (let k = 1; k < edges.length; k++) {
    const [a, b] = edges[k - 1],
      [c, d] = edges[k];
    const length = (a.distanceTo(c) + b.distanceTo(d)) / 2;
    const count = Math.ceil(length / 0.24);
    const point = (side: number, t: number, h: number) =>
      a.clone().lerp(c, t).lerp(b.clone().lerp(d, t), side).setY(h);
    for (let j = 0; j < count; j++) {
      const t = j / count,
        u = (j + 0.95) / count;
      const l = point(0, t, y),
        r = point(1, t, y),
        m = point(0, u, y),
        n = point(1, u, y);
      quad(l, r, n, m, [0xb48456, 0xa47651, 0xbf9164, 0xb28660, 0xaa7953][(j * 7 + k) % 5]);
      quad(m, n, point(1, (j + 1) / count, y), point(0, (j + 1) / count, y), 0x654837);
    }
    for (const side of [0, 1]) {
      quad(
        point(side, 0, y),
        point(side, 1, y),
        point(side, 1, y - 0.34),
        point(side, 0, y - 0.34),
        0x735138,
      );
      const railSide = side === 0 ? 0.055 : 0.945;
      for (let j = 0; j < Math.ceil(length / 3); j++) {
        const v = point(railSide, j / Math.ceil(length / 3), y);
        supports.push(new T.Matrix4().makeScale(0.2, 2.2, 0.2).setPosition(v.x, y - 1.13, v.z));
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const deck = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.86 }),
  );
  // Each pair of triangles spans one plank. Grain runs across the walk.
  const uv = [];
  for (let i = 0; i < verts.length; i += 18) {
    const row = ((i / 18) * 7) % 17;
    const start = row / 17,
      end = start + 0.108;
    uv.push(start, 0, start, 1, end, 1, start, 0, end, 1, end, 0);
  }
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  deck.name = "FurongBoardwalk";
  deck.receiveShadow = true;
  model.add(deck);
  const access = new T.Mesh(
    new T.BoxGeometry(15, 0.24, 3),
    new T.MeshStandardMaterial({ color: 0xaa7850 }),
  );
  access.position.set(249, y - 0.12, -114);
  access.name = "BoardwalkAccess";
  model.add(access);
  // Resolve the drop to the timber landing without a vertical jump.
  const steps = {
    geometry: new T.BoxGeometry(0.43, 1, 3),
    material: new T.MeshStandardMaterial({ color: 0xb5a692, roughness: 0.9 }),
  };
  // Individual meshes keep the surface index aware of each tread.
  for (let i = 0; i < 8; i++) {
    const tread = new T.Mesh(steps.geometry, steps.material);
    const top = y + ((16.54 - y) * (i + 1)) / 8;
    tread.scale.y = top - 14.9;
    tread.position.set(256.5 + 0.43 * (i + 0.5), (14.9 + top) / 2, -114);
    tread.name = "BoardwalkStep" + i;
    tread.receiveShadow = tread.castShadow = true;
    model.add(tread);
  }
  const piles = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ color: 0x684734 }),
    supports.length,
  );
  piles.name = "BoardwalkPiles";
  piles.userData.visualProxy = true;
  supports.forEach((m, i) => piles.setMatrixAt(i, m));
  model.add(piles);
}
export function lakeside(model: T.Group) {
  timberWalk(model);
  const vertices: number[] = [];
  for (const path of links) {
    const samples = new T.CatmullRomCurve3(
      path.map(([x, z]) => new T.Vector3(x, 0, z)),
    ).getSpacedPoints(100);
    const offset = vertices.length / 3;
    for (let i = 0; i < samples.length; i++) {
      const dir = samples[Math.min(i + 1, 100)]
        .clone()
        .sub(samples[Math.max(0, i - 1)])
        .normalize();
      for (const side of [-1, 1])
        vertices.push(
          samples[i].x + side * dir.z * 2,
          0.16 + offset * 0.00002,
          samples[i].z - side * dir.x * 2,
        );
    }
  }
  const indices: number[] = [];
  for (let k = 0; k < links.length; k++)
    for (let i = 0; i < 100; i++) {
      const a = k * 202 + i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  const mesh = new T.Mesh(
    drape(g),
    new T.MeshStandardMaterial({ name: "d9d1bc", color: 0xd9d1bc, side: T.DoubleSide }),
  );
  mesh.name = "LakesidePromenade";
  mesh.receiveShadow = true;
  model.add(mesh);
}

export function bankTrees() {
  const trees: number[][] = [];
  for (let j = 0; j < 30; j++)
    for (let i = 0; i < 16; i++) {
      const x = 242 + i * 6.2 + 1.8 * Math.sin(j * 57 + i),
        z = -404 + j * 6.5 + 2 * Math.sin(i * 21 + j);
      const edge =
        bank
          .slice(9)
          .concat([[255, -187.5]])
          .findIndex(([, v]) => v >= z) + 9;
      const [a, b] = bank[edge - 1],
        [u, v] = bank[edge] ?? [255, -187.5];
      if (x < a + ((u - a) * (z - b)) / (v - b) + 4 || x > 331 || z > -243) continue;
      const near = links.some((path) =>
        path.slice(1).some(([u, v], k) => {
          const [a, b] = path[k],
            dx = u - a,
            dz = v - b;
          const t = T.MathUtils.clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz), 0, 1);
          return Math.hypot(x - a - t * dx, z - b - t * dz) < 5;
        }),
      );
      if (!near) trees.push([x, z, 9 + 3 * Math.sin(i * 7 + j * 12)]);
    }
  return trees;
}

export const northPond = [
  [136, -511],
  [115, -532],
  [96, -558],
  [93, -575],
  [99, -587],
  [117, -598],
  [136, -614],
  [147, -648],
  [155, -639],
  [159, -612],
  [170, -593],
  [195, -577],
  [211, -558],
  [225, -521],
  [188, -515],
];
export function pondGeometry() {
  return new T.ShapeGeometry(new T.Shape(northPond.map(([x, z]) => new T.Vector2(x, -z)))).rotateX(
    -Math.PI / 2,
  );
}
function contains(points: number[][], x: number, z: number) {
  return points.reduce((inside, [a, b], i) => {
    const [u, v] = points[(i + 1) % points.length];
    return b > z !== v > z && x < a + ((u - a) * (z - b)) / (v - b) ? !inside : inside;
  }, false);
}
export function inPond(x: number, z: number) {
  return contains(northPond, x, z) || contains(bank, x, z);
}
