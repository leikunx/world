import { type Campus, post, round } from "./campus";
import { Form, detailRange, type XYZ } from "./nature-geometry";
import { canopy, fineLeaf, leaf } from "./plants";
import { lakeLevel, terrainHeight } from "./relief";
import { stepsAtDam } from "./reservoir-path";

// West bank, in metres. The last two coordinates give the horizontal
// spread of the main bough from each dry root towards the water. The long
// northern bough crosses the seats only after clearing head height.
const trees = [
  [-71.3, -464.5, 11.2, 1.57],
  [-73.1, -431.7, 5.7, 1.9],
  [-78.3, -417.9, 5.2, 3.2],
  [-92, -362.8, 6.6, -2.45],
] as const;
const greens = ["#516a34", "#315231", "#496433", "#617839"];

function leaningTree(c: Campus, x: number, z: number, dx: number, dz: number) {
  const base = terrainHeight(x, z);
  const trunk = new Form(c.high);
  const branch = (along: number, height: number, side = 0): XYZ => [
    along * dx - side * dz,
    height,
    along * dz + side * dx,
  ];
  const fork = branch(0.21, 3.44, -0.018);
  trunk.sweep("#59493b", [
    [0, -0.18, 0, 0.34],
    [...branch(0.014, 0.44), 0.235],
    [...branch(0.069, 1.89, 0.017), 0.195],
    [...fork, 0.154],
    [...branch(0.46, 3.92, -0.059), 0.123],
    [...branch(0.63, 4.09, 0.026), 0.089],
    [...branch(0.78, 3.83, 0.08), 0.062],
    [...branch(1, 3.21, 0.031), 0.018],
  ]);
  const limbs = [
    [fork, branch(0.06, 6.7, 0.26)],
    [fork, branch(0.37, 6.15, -0.41)],
    [branch(0.46, 3.92, -0.059), branch(0.73, 5.34, -0.25)],
    [branch(0.63, 4.09, 0.026), branch(0.82, 5.86, 0.31)],
    [branch(0.78, 3.83, 0.08), branch(1, 3.21, 0.031)],
  ] as const;
  c.solid(x, z, 0.54, 0.54, 3.4);
  c.base = base;
  for (const [i, [from, to]] of limbs.entries()) {
    const mid: XYZ = [
      (from[0] + to[0]) / 2,
      (from[1] + to[1]) / 2 + 0.48,
      (from[2] + to[2]) / 2 - 0.21,
    ];
    const r = 0.109 - i * 0.019;
    trunk.sweep(
      "#51483d",
      [
        [...from, r],
        [...mid, r * 0.63],
        [...to, r * 0.25],
      ],
      6,
    );
    for (let j = 0; j < 4; j++) {
      const a = 2.37 * (4 * i + j);
      const [u, h, v] = j < 2 ? mid : to;
      const tip: XYZ = [
        u + 1.25 * Math.cos(a),
        h + (i < 3 ? 0.35 : -0.58) + j * 0.18,
        v + 1.14 * Math.sin(a),
      ];
      trunk.twig("#4d4336", [u, h, v], tip, r * 0.39, 0.012);
      if (i >= 2) {
        for (let k = 0; k < 3; k++) {
          const angle = a + k * 2.4;
          const end: XYZ = [
            tip[0] + 0.87 * Math.cos(angle),
            tip[1] + 0.4 * Math.sin(i + j * 2 + k),
            tip[2] + 0.86 * Math.sin(angle),
          ];
          trunk.twig("#544337", tip, end, 0.018, 0.006);
          if (c.high)
            for (let m = 0; m < 5; m++) {
              const q = m * 2.31 + a;
              trunk.leaf(
                greens[(k + m) % 4]!,
                end,
                [
                  end[0] + 0.28 * Math.cos(q),
                  end[1] - 0.22 * Math.sin(q) - 0.12,
                  end[2] + 0.25 * Math.sin(q),
                ],
                0.065,
                q,
              );
            }
        }
      }
      const size = i < 3 ? 4.2 : 2.4;
      for (const turn of [a, a + 1.57])
        c.add(
          canopy,
          x + tip[0],
          tip[1],
          z + tip[2],
          size,
          0.67 * size,
          1,
          greens[(i + j) % greens.length]!,
          turn,
          0.14 * Math.cos(a),
          0.21,
        );
    }
  }
  // The lowest hanging sprig is beyond both the bench and the walk.
  const tip = branch(1, 3.21, 0.031);
  const tail = branch(1.04, 2.26, -0.045);
  trunk.sweep(
    "#4d4136",
    [
      [...tip, 0.039],
      [...tail, 0.027],
      [...branch(1.07, 1.82, 0.01), 0.018],
      [...branch(1.095, 1.63, 0.048), 0.005],
    ],
    5,
  );
  const mesh = trunk.mesh("思源谷 · 探水枝", [x, base, z]);
  c.scene.add(mesh);
  c.base = undefined;
}

function slenderPalm(c: Campus, x: number, z: number, height: number) {
  c.base = terrainHeight(x, z);
  c.solid(x, z, 0.36, 0.36, height);
  c.add(post, x, height / 2 - 0.04, z, 0.178, height + 0.12, 0.178, "#a49b85");
  for (let i = 1; i < 21; i++) {
    const y = height * (i / 21);
    const r = 0.19 - (0.026 * i) / 21;
    c.add(post, x, y, z, r, 0.07, r, "#817865");
  }
  c.add(round, x, height - 0.36, z, 0.4, 0.86, 0.4, "#64593f");
  const turn = z * 1.6;
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    c.add(
      c.high ? fineLeaf : leaf,
      x,
      height - 0.5 * t,
      z,
      0.97,
      1.04,
      0.84 + 0.14 * Math.sin(i * 2.38 + turn),
      greens[i % 4]!,
      turn + i * 2.4,
      0,
      t * 1.44 - 0.7,
    );
  }
  c.base = undefined;
}
function stoneGarden(c: Campus) {
  const x = stepsAtDam.x + 2.05,
    z = stepsAtDam.z - 20.4;
  c.base = lakeLevel;
  c.tree(x + 1.42, z - 0.67, false, 1.23);
  const border = new Form(c.high);
  for (const side of [-1, 1]) {
    c.box(x + 2.05 * side, 0.033, z - 0.44, 1.88, 0.098, 1.36, "#675740");
    c.solid(x + 2.05 * side, z - 0.44, 1.88, 1.36, 0.57);
    for (let i = 0; i < 6; i++) {
      const u = side * (1.21 + 0.32 * i);
      for (let k = 0; k < 4; k++) {
        const v = -0.93 + k * 0.32;
        c.add(
          canopy,
          x + u,
          0.32,
          z + v,
          0.89,
          0.77,
          1,
          greens[(i + k) % greens.length]!,
          i * 1.8 + k * 2.4,
        );
        for (let j = 0; j < (c.high ? 7 : 4); j++) {
          const a = 2.4 * j + i;
          border.leaf(
            greens[(i + j) % greens.length]!,
            [u, 0.067, v],
            [u + 0.28 * Math.cos(a), 0.45 + 0.22 * c.rnd(), v + 0.27 * Math.sin(a)],
            0.035,
            a,
          );
        }
      }
    }
  }
  // Flush ground spotlight to the right of the main inscription.
  c.box(x + 0.97, 0.086, z + 0.9, 0.27, 0.13, 0.14, "#534b42", -0.38, 0, 0.5);
  c.box(x + 0.98, 0.15, z + 0.861, 0.23, 0.05, 0.11, "#d4ccb1", -0.38, 0, 0.5);
  c.scene.add(detailRange(border.mesh("思源谷 · 题石地被", [x, lakeLevel, z]), 38));
  c.base = undefined;
}

export function reservoirGrove(c: Campus) {
  const { seed, base } = c;
  c.seed = 583;
  const first = c.game.obstacles.length;
  stoneGarden(c);
  for (const [x, z, dx, dz] of trees) leaningTree(c, x, z, dx, dz);
  // Tall thin stems in the clearing beyond the pavilion, east of the loop.
  for (const [x, z, h] of [
    [1.7, -396.3, 12.4],
    [3.2, -394.3, 16.3],
    [1.1, -392.7, 14.4],
    [3.4, -390.6, 13.3],
    [1.8, -388.45, 15.6],
  ] as const)
    slenderPalm(c, x, z, h);
  c.markMovedObstacles(first);
  c.seed = seed;
  c.base = base;
}
