import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Vector3 } from "three";
import { ridge } from "../campus";
import { branch } from "../postcard-garden";
import { artsBox } from "./finish";
import { frame, level, type Site } from "./frame";

// 417-基2 and 艺术学院/12.jpg (A) establish the continuous sloping granite,
// the vertical inscription, exposed roots on the right, and a short masonry
// base. The dimensions, plane, stone tones and individual root paths are D.
const rockAxes = { x: 454.97, z: 372.94, yaw: -0.12 };
const pavement = level(1);
const mainX = 1.56;
const mainZ = -0.7;
const mainYaw = -0.39;
const faceZ = 0.91;

const carvedRockFace = {
  axes: frame(rockAxes, mainX, mainZ, mainYaw),
  z: faceZ,
  y: pavement + 1.78,
  width: 1.86,
  height: 1.82,
};
type Volume = {
  width: number;
  depth: number;
  height: number;
  tilt: number;
  seed: number;
  cut?: number;
};

// Weld the existing ridge vertices before forming and smoothing the three
// masses. Trimming only the front half of the main slab gives it a real
// continuous inscription plane in the same volume as its sloping shoulder.
function granite({ width, depth, height, tilt, seed, cut }: Volume) {
  const source = ridge.getAttribute("position");
  const positions: number[] = [];
  const indices: number[] = [];
  const vertices = new Map<string, number>();
  for (let i = 0; i < source.count; i++) {
    const x = source.getX(i);
    const y = source.getY(i);
    const z = source.getZ(i);
    const key = [x, y, z].map((v) => Math.round(v * 1e5)).join(",");
    let index = vertices.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      vertices.set(key, index);
      const chips = 0.037 * Math.sin(13 * x + 8 * y - 7 * z + seed);
      const warp = 0.061 * Math.cos(7 * x - 5 * y + 9 * z + seed);
      // The massive exposed bed breaks through the pavement. Flatten the
      // toe instead of balancing the carved face on a spherical contact.
      const broad = (t: number) => Math.sign(t) * Math.pow(Math.abs(t), 0.72);
      const localX = width * broad(x) + 0.07 * y + chips;
      const localY = Math.max(
        -0.13 + y * 0.05,
        Math.min(
          height + 0.038,
          height * (0.365 + broad(y) * 0.62) + tilt * x * (0.58 + 0.42 * y) + warp,
        ),
      );
      const localZ = depth * broad(z) + 0.035 * y + warp;
      positions.push(localX, localY, cut === undefined ? localZ : Math.min(cut, localZ));
    }
    indices.push(index);
  }
  const mesh = new BufferGeometry();
  mesh.setAttribute("position", new Float32BufferAttribute(positions, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  // Share the Arts finish with the monolithic stone. Default masonry
  // applies repeated horizontal construction joints to pale instances.
  mesh.userData.finish = artsBox.userData.finish;
  return mesh;
}

const main = granite({
  width: 2.03,
  depth: 1.72,
  height: 3.62,
  tilt: 0.68,
  seed: 3.11,
  cut: faceZ,
});
const shoulder = granite({ width: 0.93, depth: 1.36, height: 2.37, tilt: 0.23, seed: 0.91 });
const back = granite({ width: 1.14, depth: 1.13, height: 2.88, tilt: -0.2, seed: 2.4 });

type RootPoint = readonly [x: number, y: number, z: number];
function limbs(s: Site, points: readonly RootPoint[], rootWidth: number, shade: string) {
  let radius = rootWidth;
  for (const [i, [x, y, z]] of points.slice(0, -1).entries()) {
    const [endX, endY, endZ] = points[i + 1]!;
    branch(s.c, x, pavement + y, z, endX - x, endY - y, endZ - z, radius, shade);
    radius *= 0.72;
  }
}

// Curved, tapering roots share a single closed mesh, including their
// thinner offshoots. The cut ends lie inside the trunk or masonry.
function exposedRoots() {
  const paths = [
    {
      points: [
        [3.04, 2.33, 1.64],
        [2.846, 2.22, 1.964],
        [2.546, 1.9, 2.231],
        [2.376, 1.62, 2.235],
        [2.257, 1.3, 2.16],
        [2.231, 0.73, 2.347],
      ],
      width: 0.161,
    },
    {
      points: [
        [3.05, 2.31, 1.71],
        [3.118, 2.16, 2.437],
        [3.045, 1.87, 2.742],
        [2.946, 1.52, 2.849],
        [2.834, 1.17, 2.909],
        [2.751, 0.73, 2.914],
      ],
      width: 0.124,
    },
    {
      points: [
        [3.08, 2.29, 1.68],
        [3.322, 2.14, 2.442],
        [3.459, 1.89, 2.648],
        [3.504, 1.46, 2.743],
        [3.636, 0.73, 2.808],
      ],
      width: 0.112,
    },
    {
      points: [
        [3.05, 2.3, 1.72],
        [3.148, 2.03, 2.555],
        [3.264, 1.71, 2.85],
        [3.353, 1.31, 2.819],
        [3.37, 0.73, 2.849],
      ],
      width: 0.101,
    },
    {
      points: [
        [3.01, 2.29, 1.65],
        [2.625, 2.11, 1.863],
        [2.413, 1.86, 1.994],
        [2.226, 1.55, 1.925],
        [2.18, 1.13, 2.038],
        [2.114, 0.73, 1.85],
      ],
      width: 0.112,
    },
    {
      points: [
        [3.053, 2.201, 2.323],
        [2.803, 2.0, 2.445],
        [2.724, 1.82, 2.648],
        [2.83, 1.65, 2.76],
        [2.741, 1.47, 2.782],
        [2.605, 0.73, 2.797],
      ],
      width: 0.065,
    },
    {
      points: [
        [3.252, 2.224, 2.211],
        [3.333, 2.125, 2.422],
        [3.238, 1.97, 2.607],
        [3.129, 1.69, 2.842],
        [3.066, 1.23, 2.87],
        [2.968, 0.73, 2.935],
      ],
      width: 0.052,
    },
    {
      points: [
        [2.613, 2.0, 2.109],
        [2.406, 1.84, 2.023],
        [2.273, 1.58, 2.012],
        [2.221, 1.34, 2.044],
        [2.171, 0.73, 2.158],
      ],
      width: 0.093,
    },
    {
      points: [
        [2.662, 2.04, 2.132],
        [2.689, 1.98, 2.257],
        [2.448, 1.69, 2.322],
        [2.428, 1.42, 2.457],
        [2.326, 1.12, 2.408],
        [2.364, 0.73, 2.653],
      ],
      width: 0.055,
    },
  ] as const;
  const xyz: number[] = [],
    indices: number[] = [];
  const sides = 7,
    steps = 12;
  for (const { points, width } of paths) {
    const spine = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
    const axes = spine.computeFrenetFrames(steps, false);
    const first = xyz.length / 3,
      last = first + steps * sides;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        at = spine.getPointAt(t),
        n = axes.normals[i]!,
        b = axes.binormals[i]!;
      const radius = width * (1.03 - 0.9 * t + 0.04 * Math.sin(13 * t));
      for (let j = 0; j < sides; j++) {
        const a = (j * Math.PI * 2) / sides,
          r = radius * (1 + 0.1 * Math.sin(9 * a + t * 4));
        const p = at
          .clone()
          .addScaledVector(n, r * Math.cos(a))
          .addScaledVector(b, r * Math.sin(a));
        xyz.push(p.x, p.y, p.z);
        if (i === steps) continue;
        const u = first + i * sides + j,
          v = first + i * sides + ((j + 1) % sides);
        indices.push(u, v, v + sides, u, v + sides, u + sides);
      }
    }
    for (let j = 1; j < sides - 1; j++)
      indices.push(first, first + j + 1, first + j, last, last + j, last + j + 1);
  }
  const mesh = new BufferGeometry();
  mesh.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  mesh.userData.finish = artsBox.userData.finish;
  return mesh;
}
const roots = exposedRoots();

function tree(s: Site) {
  const bark = "#635347";
  limbs(
    s,
    [
      [3.04, 1.94, 1.63],
      [3.12, 2.94, 1.58],
      [3.29, 5.36, 1.62],
    ],
    0.265,
    bark,
  );
  limbs(
    s,
    [
      [3.03, 2.12, 1.55],
      [2.87, 3.08, 1.42],
      [2.63, 4.72, 1.33],
    ],
    0.168,
    "#715d4e",
  );
  limbs(
    s,
    [
      [3.12, 2.68, 1.62],
      [3.34, 3.67, 1.73],
      [3.7, 4.87, 1.85],
    ],
    0.129,
    "#69584b",
  );
  s.c.add(roots, 0, pavement, 0, 1, 1, 1, "#604f41");

  if (!s.c.scene.userData.artSection) {
    // Use the shared foliage renderer for the leafy canopy. The trunks and
    // roots go through the geometry schedule in both the game and Blender.
    const datum = s.c.base;
    s.c.base = (datum ?? 0) + pavement + 2.12;
    s.c.crown(3.21, 1.6, 0.96, 4.05);
    s.c.base = datum;
  }
}

function masonryFoot(s: Site) {
  // Only the tree-side shoulder has a built retainer. The main slab
  // continues into the paving on the left.
  s.box(2.96, 2.66, 1.69, 0.62, pavement - 0.021, pavement + 0.74, "#79776c");
  for (let row = 0; row < 3; row++) {
    const y = pavement + row * 0.245 + 0.008;
    for (let j = 0; j < 4; j++) {
      const x = 2.336 + j * 0.408 + (row % 2 ? 0.025 : -0.012);
      const tone = ["#aaa89e", "#b1ada2", "#a8a59a", "#b5b0a5"][(j + row) % 4]!;
      s.box(x, 2.98, 0.387, 0.075, y, y + 0.225, tone);
    }
  }
  s.box(2.96, 2.67, 1.71, 0.71, pavement + 0.73, pavement + 0.81, "#beb9ac");
}

export function weatheredRock(s: Site) {
  const previous = s.axes;
  s.at(rockAxes, "417 A楼");
  s.c.add(main, mainX, pavement, mainZ, 1, 1, 1, "#a5a198", mainYaw);
  s.c.add(back, 3.42, pavement - 0.03, -1.68, 1, 1, 1, "#9e9a90", 0.11);
  s.c.add(shoulder, 3, pavement - 0.04, 1.57, 1, 1, 1, "#ada99e", 0.18);
  masonryFoot(s);
  tree(s);

  // Only the legible fragments on 417/实拍269 and the closer side view.
  // Stop before the obscured lower characters. Do not guess a signature.
  const face = carvedRockFace;
  s.at(face.axes);
  const spacing = face.height / 5.55;
  for (const [i, column] of ["为建设一流", "高等艺术", "教育"].entries()) {
    const x = face.width * (0.267 - 0.238 * i);
    for (const [j, letter] of [...column].entries()) {
      const y = face.y + (1.96 - j) * spacing - 0.053 * i;
      s.label(letter, x, face.z + 0.007, y, 0.296, 0.336, 0, "transparent", "#9a753c");
    }
  }
  s.at(rockAxes);

  // Existing three footprints and height intervals are copied verbatim.
  for (const [x, z, r, h] of [
    [1.56, -0.7, 2.85, 3.68],
    [2.36, 1.57, 2.17, 2.97],
    [3.42, -1.68, 1.92, 2.93],
  ] as const)
    s.block(x, z, 1.34 * r, 1.57 * r, pavement, pavement + h);
  s.at(previous);
}
