import type * as T from "three";
import type { mergeGeometries as Merge } from "three/addons/utils/BufferGeometryUtils.js";
export function carFactory(
  T: Pick<
    typeof import("three"),
    | "BoxGeometry"
    | "BufferAttribute"
    | "BufferGeometry"
    | "CircleGeometry"
    | "Color"
    | "CubicInterpolant"
    | "CylinderGeometry"
    | "DoubleSide"
    | "DynamicDrawUsage"
    | "ExtrudeGeometry"
    | "Float32BufferAttribute"
    | "Group"
    | "InstancedMesh"
    | "LatheGeometry"
    | "Material"
    | "MathUtils"
    | "Matrix4"
    | "Mesh"
    | "MeshBasicMaterial"
    | "MeshPhongMaterial"
    | "Object3D"
    | "Shape"
    | "ShapeUtils"
    | "Sphere"
    | "Vector2"
    | "Vector3"
  >,
  mergeGeometries: typeof Merge,
) {
  type Point = [number, number, number];
  type Surfaces = Record<
    "red" | "glass" | "black" | "carbon" | "metal" | "white" | "rear" | "brake",
    Panels
  >;

  // Assemble a single indexed mesh per finish for both phone and desktop.
  class Panels {
    private positions: number[] = [];
    private indices: number[] = [];

    grid(rows: Point[][], reverse = false) {
      const start = this.positions.length / 3;
      const width = rows[0]!.length;
      for (const row of rows) for (const p of row) this.positions.push(...p);
      for (let j = 1; j < rows.length; j++)
        for (let i = 1; i < width; i++) {
          const a = start + (j - 1) * width + i - 1,
            b = a + width;
          if (reverse) this.indices.push(a, a + 1, b, b, a + 1, b + 1);
          else this.indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
    }

    // Project the outline along the dominant normal for concave trim pieces.
    face(path: Point[]) {
      const v = path.map((p) => new T.Vector3(...p));
      const normal = new T.Vector3();
      for (let i = 0; i < v.length; i++)
        normal.add(new T.Vector3().crossVectors(v[i]!, v[(i + 1) % v.length]!));
      const axis = normal.toArray().map(Math.abs);
      const drop = axis.indexOf(Math.max(...axis));
      const contour = path.map((p) => new T.Vector2(p[(drop + 1) % 3]!, p[(drop + 2) % 3]!));
      const start = this.positions.length / 3;
      for (const p of path) this.positions.push(...p);
      for (const tri of T.ShapeUtils.triangulateShape(contour, []))
        for (const i of tri) this.indices.push(start + i);
    }

    solid(path: Point[], offset: Point) {
      const far = path.map(([x, y, z]): Point => [x + offset[0], y + offset[1], z + offset[2]]);
      this.face(path);
      this.face(far);
      for (let i = 0; i < path.length; i++) {
        const j = (i + 1) % path.length;
        this.grid([
          [path[i]!, path[j]!],
          [far[i]!, far[j]!],
        ]);
      }
    }

    finish(group: T.Group, name: string, mat: T.Material) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
      geometry.setIndex(this.indices);
      geometry.computeVertexNormals();
      mat.side = T.DoubleSide;
      const mesh = new T.Mesh(geometry, mat);
      mesh.name = name;
      mesh.castShadow = mesh.receiveShadow = !("isMeshBasicMaterial" in mat);
      group.add(mesh);
      return mesh;
    }
  }

  type Top = (x: number, z: number, lift: number) => Point;
  type Outline = [number, number][];
  const samples = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

  function wing(s: Surfaces) {
    // A curved, tapered airfoil, supported on the deck outside the rear glazing.
    const rails = samples(24).map((t) => {
      const x = t * 1.926 - 0.963,
        bend = x * x;
      const y = 1.081 + 0.036 * bend,
        z = 2.037 - 0.066 * bend;
      return [
        [x, y - 0.024, z - 0.127],
        [x, y + 0.009, z - 0.099],
        [x, y + 0.018, z + 0.012],
        [x, y + 0.049, z + 0.108],
        [x, y + 0.023, z + 0.119],
        [x, y - 0.013, z + 0.034],
        [x, y - 0.036, z - 0.083],
        [x, y - 0.024, z - 0.127],
      ] as Point[];
    });
    s.carbon.grid(rails.map((r) => r.slice(0, 4)));
    s.carbon.grid(rails.map((r) => r.slice(4)));
    s.red.grid(rails.map((r) => [r[3]!, r[4]!]));
    for (const side of [-1, 1]) {
      const bracket = (x: number, points: Outline) =>
        points.map(([z, y]): Point => [x * side, y, z]);
      s.carbon.solid(
        bracket(0.465, [
          [1.819, 0.838],
          [1.94, 0.848],
          [2.121, 1.091],
          [1.995, 1.073],
        ]),
        [side * 0.052, 0, 0],
      );
      s.red.solid(
        bracket(0.958, [
          [1.804, 1.048],
          [1.89, 1.141],
          [2.133, 1.192],
          [2.1, 1.076],
          [2.041, 1.024],
        ]),
        [side * 0.022, 0, 0],
      );
    }
  }

  function bumpers(s: Surfaces) {
    // Full-width splitter and a venturi diffuser. The electric car has no exhausts.
    const outline = (y: number, points: Outline) => points.map(([x, z]): Point => [x, y, z]);
    s.carbon.solid(
      outline(0.127, [
        [-1.001, -1.911],
        [-0.975, -2.153],
        [-0.827, -2.327],
        [-0.471, -2.386],
        [0.471, -2.386],
        [0.827, -2.327],
        [0.975, -2.153],
        [1.001, -1.911],
      ]),
      [0, 0.044, 0],
    );
    s.carbon.solid(
      outline(0.124, [
        [-1.014, 1.873],
        [-0.972, 2.226],
        [-0.81, 2.346],
        [0.81, 2.346],
        [0.972, 2.226],
        [1.014, 1.873],
      ]),
      [0, 0.053, 0],
    );
    const nose = (points: Outline, z: number) => points.map(([x, y]): Point => [x, y, z]);
    s.black.solid(
      nose(
        [
          [-0.54, 0.174],
          [-0.372, 0.386],
          [0.372, 0.386],
          [0.54, 0.174],
        ],
        -2.326,
      ),
      [0, 0, 0.059],
    );
    s.carbon.solid(
      nose(
        [
          [-0.845, 0.202],
          [-0.727, 0.345],
          [-0.45, 0.404],
          [0.45, 0.404],
          [0.727, 0.345],
          [0.845, 0.202],
          [0.74, 0.143],
          [-0.74, 0.143],
        ],
        2.302,
      ),
      [0, 0, -0.113],
    );
    s.black.face(
      nose(
        [
          [-0.69, 0.189],
          [-0.529, 0.351],
          [0.529, 0.351],
          [0.69, 0.189],
        ],
        2.304,
      ),
    );
    s.black.solid(
      nose(
        [
          [-0.419, 0.371],
          [-0.328, 0.609],
          [0.328, 0.609],
          [0.419, 0.371],
        ],
        2.3,
      ),
      [0, 0, -0.048],
    );
    for (const x of [-0.642, -0.421, -0.204, 0.204, 0.421, 0.642]) {
      s.carbon.solid(
        [
          [x - 0.013, 0.125, 1.817],
          [x - 0.013, 0.126, 2.368],
          [x - 0.013, 0.282, 2.333],
          [x - 0.013, 0.329, 2.171],
        ],
        [0.026, 0, 0],
      );
    }
    for (const side of [-1, 1]) {
      // Follow the bumper around each corner with a ruled surface. A flat polygon
      // would cut through the bodywork between the inner edge and the outer lip.
      function vent(
        section: [number, number, number][],
        depth: (x: number) => number,
        backing: number,
      ) {
        const rows = section.map(([x, bottom, top]) =>
          [bottom, top].map((y): Point => [side * x, y, depth(x)]),
        );
        s.black.grid(rows);
        const border = rows.map((r) => r[0]!).concat(rows.map((r) => r[1]!).reverse());
        border.push(border[0]!);
        s.black.grid(
          border.map(([x, y, z]) => [
            [x, y, z],
            [x, y, z + backing],
          ]),
        );
      }
      const front = (x: number) => -2.325 + 0.415 * Math.max(0, x - 0.704);
      vent(
        [
          [0.511, 0.19, 0.203],
          [0.586, 0.185, 0.38],
          [0.704, 0.181, 0.424],
          [0.79, 0.197, 0.452],
          [0.848, 0.236, 0.466],
          [0.883, 0.455, 0.47],
        ],
        front,
        0.105,
      );
      for (let i = 0; i < 3; i++) {
        const y = 0.22 + 0.048 * i;
        s.carbon.grid(
          [0.57, 0.704, 0.819].map((x) => {
            const h = y + (x - 0.57) * 0.295;
            return [
              [x * side, h, front(x) - 0.011],
              [x * side, h + 0.016, front(x) - 0.009],
            ];
          }),
        );
      }
      const rear = (x: number) => 2.311 - 0.423 * Math.max(0, x - 0.792);
      vent(
        [
          [0.46, 0.411, 0.43],
          [0.718, 0.33, 0.544],
          [0.792, 0.335, 0.581],
          [0.849, 0.347, 0.6],
          [0.896, 0.548, 0.58],
        ],
        rear,
        -0.124,
      );
      for (let i = 0; i < 3; i++) {
        const x = 0.616 + i * 0.067;
        s.carbon.face(
          [
            [x, 0.408],
            [x + 0.043, 0.478 + i * 0.021],
            [x + 0.073, 0.488 + i * 0.021],
            [x + 0.035, 0.396],
          ].map(([u, v]) => [u! * side, v!, rear(u!) + 0.009]),
        );
      }
    }
  }

  function flanks(s: Surfaces, side: number) {
    const panel = (points: [number, number, number][]) =>
      points.map(([z, y, x]): Point => [side * x, y, z]);
    // A swept sill curves up behind the single door to feed the rear cooling duct.
    s.carbon.solid(
      panel([
        [-1.02, 0.121, 0.94],
        [-0.91, 0.226, 0.93],
        [0.28, 0.194, 0.951],
        [0.973, 0.338, 0.965],
        [0.985, 0.118, 0.983],
      ]),
      [-side * 0.142, 0, 0],
    );
    s.red.grid([
      panel([
        [-1.0, 0.153, 0.952],
        [0.3, 0.156, 0.967],
        [0.958, 0.207, 0.999],
      ]),
      panel([
        [-1.0, 0.186, 0.945],
        [0.3, 0.185, 0.965],
        [0.958, 0.245, 0.997],
      ]),
    ]);
    s.black.grid([
      panel([
        [0.02, 0.309, 0.93],
        [0.038, 0.339, 0.938],
        [0.078, 0.39, 0.938],
      ]),
      panel([
        [0.53, 0.306, 0.952],
        [0.646, 0.461, 0.94],
        [0.719, 0.662, 0.984],
      ]),
      panel([
        [0.78, 0.367, 0.995],
        [0.873, 0.541, 1.003],
        [0.936, 0.716, 1.016],
      ]),
    ]);
    s.carbon.grid([
      panel([
        [0.078, 0.39, 0.94],
        [0.721, 0.66, 0.986],
        [0.937, 0.718, 1.018],
      ]),
      panel([
        [0.037, 0.365, 0.943],
        [0.706, 0.616, 0.994],
        [0.938, 0.675, 1.016],
      ]),
    ]);
    s.red.grid([
      panel([
        [-0.73, 0.252, 0.946],
        [0.36, 0.257, 0.957],
        [0.766, 0.326, 0.993],
        [0.985, 0.61, 1.018],
      ]),
      panel([
        [-0.73, 0.269, 0.945],
        [0.36, 0.294, 0.957],
        [0.766, 0.39, 1.01],
        [0.985, 0.713, 1.015],
      ]),
    ]);
    s.carbon.solid(
      panel([
        [0.122, 0.704, 0.944],
        [0.302, 0.71, 0.949],
        [0.331, 0.736, 0.947],
        [0.16, 0.732, 0.942],
      ]),
      [-side * 0.025, 0, 0],
    );
    // The paired guide vanes sweep into the recess ahead of each rear wheel.
    for (const delta of [0, 0.064]) {
      s.carbon.grid([
        panel([
          [0.287, 0.361 + delta, 0.951],
          [0.663, 0.435 + delta, 0.993],
          [0.852, 0.49 + delta, 1.013],
        ]),
        panel([
          [0.302, 0.366 + delta, 0.954],
          [0.66, 0.455 + delta, 0.995],
          [0.86, 0.514 + delta, 1.011],
        ]),
      ]);
    }
    // Mirrors on swept, narrow stalks.
    s.carbon.solid(
      panel([
        [-0.755, 0.79, 0.819],
        [-0.627, 0.792, 0.825],
        [-0.621, 0.903, 1.033],
        [-0.7, 0.899, 1.022],
      ]),
      [0, 0, 0.035],
    );
    const mirror: Point[][] = [];
    for (const [width, h, z] of [
      [0.018, 0.013, -0.786],
      [0.107, 0.051, -0.74],
      [0.126, 0.058, -0.661],
      [0.109, 0.049, -0.624],
    ] as const) {
      mirror.push(
        samples(12).map((t) => [
          side * (1.012 + Math.cos(t * 2 * Math.PI) * width),
          0.915 + Math.sin(t * 2 * Math.PI) * h,
          z,
        ]),
      );
    }
    s.red.grid(mirror);
    s.red.face(mirror[0]!.slice(0, -1));
    s.glass.face(mirror.at(-1)!.slice(0, -1));
  }

  function addAerodynamics(s: Surfaces, top: Top) {
    wing(s);
    bumpers(s);
    for (const sign of [-1, 1]) {
      flanks(s, sign);
      // A split, swept emblem on the nose and rear deck.
      s.metal.face([
        top(sign * 0.076, -2.14, 0.008),
        top(sign * 0.016, -2.225, 0.008),
        top(sign * 0.009, -2.184, 0.008),
      ]);
      s.metal.face([
        [sign * 0.071, 0.604, 2.31],
        [sign * 0.009, 0.551, 2.311],
        [sign * 0.014, 0.587, 2.31],
      ]);
      const vents = samples(10).map((t) => {
        const z = -1.86 + t * 0.52;
        return [
          top(sign * (0.219 - 0.064 * t), z, 0.007),
          top(sign * (0.268 + 0.155 * t), z, 0.007),
        ];
      });
      s.black.grid(vents);
      for (const t of [0.37, 0.58, 0.79]) {
        const z = -1.86 + t * 0.52;
        s.carbon.grid(
          [z, z + 0.029].map((y) => [
            top(sign * (0.219 - 0.064 * t), y, 0.013),
            top(sign * (0.268 + 0.155 * t), y, 0.024),
          ]),
        );
      }
    }
    // Recessed cooling louvres between the flying buttresses.
    s.black.grid(
      samples(15).map((t) =>
        [-1, -0.8, -0.5, 0, 0.5, 0.8, 1].map((sign) =>
          top(sign * (0.473 + 0.031 * t), 1.312 + 0.589 * t, 0.014),
        ),
      ),
    );
    for (let i = 0; i < 6; i++) {
      const z = 1.31 + 0.091 * i;
      s.carbon.grid(
        [0, 1].map((t) =>
          [-1, -0.5, 0, 0.5, 1].map((u) =>
            top(u * (0.483 + 0.006 * i), z + t * 0.063, 0.024 + 0.028 * t),
          ),
        ),
      );
    }
  }

  function addLighting(s: Surfaces, top: Top) {
    for (const sign of [-1, 1]) {
      // Lens and two distinct, tapering daytime light blades follow the fender.
      const lens = (t: number, u: number, h: number) => {
        const x = 0.526 + 0.332 * t + 0.027 * u;
        const z = -2.257 + 0.074 * t + 0.223 * t * t + (0.091 + 0.143 * t) * u;
        return top(sign * x, z, h);
      };
      s.black.grid(
        samples(22).map((t) => [lens(t, 0, 0.012), lens(t, 0.5, 0.012), lens(t, 1, 0.012)]),
      );
      for (const u of [0.055, 0.56])
        s.white.grid(
          samples(18).map((t) => {
            const q = t * 0.927 + (u > 0.5 ? 0.065 : 0.015);
            return [lens(q, u, 0.018), lens(q, u + 0.325 - 0.064 * t, 0.019)];
          }),
        );
      const tail = (x: number, y: number, depth = 0): Point => [
        sign * x,
        y,
        2.304 - Math.max(0, x - 0.755) * 0.486 + depth,
      ];
      s.black.grid([
        [
          tail(0, 0.641),
          tail(0.396, 0.612),
          tail(0.755, 0.625),
          tail(0.798, 0.63),
          tail(0.929, 0.762),
        ],
        [
          tail(0, 0.738),
          tail(0.396, 0.751),
          tail(0.755, 0.797),
          tail(0.798, 0.798),
          tail(0.929, 0.788),
        ],
      ]);
      s.rear.grid([
        [
          tail(0, 0.708, 0.008),
          tail(0.435, 0.712, 0.008),
          tail(0.71, 0.758, 0.008),
          tail(0.902, 0.749, 0.008),
        ],
        [
          tail(0, 0.724, 0.008),
          tail(0.435, 0.735, 0.008),
          tail(0.71, 0.78, 0.008),
          tail(0.902, 0.771, 0.008),
        ],
      ]);
      s.rear.grid([
        [tail(0.899, 0.769, 0.009), tail(0.772, 0.652, 0.013), tail(0.503, 0.65, 0.009)],
        [tail(0.854, 0.753, 0.01), tail(0.752, 0.679, 0.013), tail(0.526, 0.672, 0.009)],
      ]);
      s.brake.grid([
        [tail(0.448, 0.665, 0.009), tail(0.706, 0.7, 0.009), tail(0.804, 0.701, 0.009)],
        [tail(0.422, 0.696, 0.009), tail(0.706, 0.742, 0.009), tail(0.855, 0.737, 0.009)],
      ]);
    }
    s.brake.grid([
      [
        [-0.206, 0.762, 2.291],
        [0.206, 0.762, 2.291],
      ],
      [
        [-0.206, 0.782, 2.291],
        [0.206, 0.782, 2.291],
      ],
    ]);
  }

  // Cross-sections in metres along the chassis, front to rear (-Z to +Z).
  // Z, half-width, wheel-arch crest, centreline height, half-width of the canopy.
  const stations = [
    [-2.3, 0.73, 0.502, 0.484, 0.44],
    [-2.23, 0.864, 0.584, 0.513, 0.48],
    [-2.06, 0.956, 0.702, 0.565, 0.51],
    [-1.87, 0.993, 0.778, 0.617, 0.54],
    [-1.44, 1.012, 0.857, 0.683, 0.616],
    [-1.14, 0.997, 0.834, 0.74, 0.694],
    [-1.02, 0.984, 0.821, 0.805, 0.704],
    [-0.72, 0.957, 0.786, 0.982, 0.68],
    [-0.33, 0.934, 0.759, 1.17, 0.613],
    [-0.12, 0.929, 0.759, 1.219, 0.595],
    [0.23, 0.935, 0.78, 1.229, 0.588],
    [0.49, 0.95, 0.8, 1.193, 0.587],
    [0.78, 0.979, 0.844, 1.104, 0.576],
    [1.07, 1.015, 0.91, 1.001, 0.545],
    [1.4, 1.04, 0.96, 0.903, 0.514],
    [1.8, 1.022, 0.935, 0.853, 0.513],
    [2.09, 0.988, 0.901, 0.849, 0.558],
    [2.23, 0.935, 0.864, 0.863, 0.624],
    [2.286, 0.81, 0.819, 0.822, 0.65],
  ];
  const loft = new T.CubicInterpolant(
    new Float32Array(stations.map((r) => r[0]!)),
    new Float32Array(stations.flatMap((r) => r.slice(1))),
    4,
  );
  function frame(z: number) {
    const f = loft.evaluate(z);
    const w = f[0]!,
      crest = f[1]!,
      roof = f[2]!,
      rail = f[3]!;
    const d = Math.min(Math.abs(z + 1.42), Math.abs(z - 1.4));
    const arch = d <= 0.40601 ? 0.37 + Math.sqrt(Math.max(0, 0.406 ** 2 - d ** 2)) : 0.145;
    const waist = Math.max(crest - 0.123, arch + 0.036);
    const sculpt = Math.max(0, 1 - (z / 0.95) ** 2);
    // Blend a raised fender into the bonnet. Even at maximum suspension clearance
    // the top of the wheel liner must stay below the painted outer skin.
    const front = 1 - T.MathUtils.smoothstep(Math.abs(z + 1.42), 0.24, 0.65);
    const flare = (h: number, fall: number) =>
      T.MathUtils.lerp(h, Math.max(h, crest - fall), front);
    const base = flare(Math.min(crest - 0.009, roof - 0.037), 0.014);
    const lip = Math.max(arch + 0.004, 0.149);
    const section: [number, number][] = [
      [0, roof],
      [rail * 0.54, roof - 0.009],
      [rail * 0.87, flare(roof - 0.022, 0.144)],
      [rail, flare(roof - 0.043, 0.073)],
      [rail + 0.04, flare(roof - 0.063, 0.042)],
      [0.79 * w, base],
      [0.815 * w, base - 0.004],
      [0.889 * w, crest - 0.003],
      [0.931 * w, crest],
      [0.967 * w, crest - 0.014],
      [0.993 * w, Math.max(crest - 0.056, arch + 0.061)],
      [w, waist],
      [w * 0.992 - 0.017 * sculpt, waist * 0.74 + lip * 0.26],
      [w * 0.967 - 0.043 * sculpt, waist * 0.34 + lip * 0.66],
      [w * 0.958, lip + 0.025],
      [w * 0.964, lip],
      [0.654, lip],
      [0.614, 0.144],
      [0, 0.144],
    ];
    return section;
  }

  function shell(s: Surfaces) {
    // Use closely spaced stations on the cut-outs so the wheel wells stay circular.
    const samples = new Set(stations.map((row) => row[0]!));
    for (let i = 1; i < 90; i++) samples.add(-2.3 + (4.586 * i) / 90);
    for (const axle of [-1.42, 1.4]) {
      for (let i = 0; i <= 32; i++) samples.add(axle + 0.406 * Math.cos((Math.PI * i) / 32));
      for (const sign of [-1, 1]) samples.add(axle + sign * 0.407);
    }
    for (const z of [-1.089, -1.0, -0.226, 0.456, 1.015, 1.302]) samples.add(z);
    const offsets = Array.from(samples).sort((a, b) => a - b);
    const sections = offsets.map(frame);
    for (const side of [-1, 1]) {
      const rows = sections.map((row, i) => row.map(([x, y]): Point => [side * x, y, offsets[i]!]));
      function surface(band: number, z: number) {
        if (band < 3 && z >= -1.089 && z < 1.302)
          return z >= -0.226 && z < 0.456 ? s.carbon : s.glass;
        if (band === 4 && z >= -1 && z < 1.015) return s.glass;
        if (band === 5 && z >= -1 && z < 1.015) return s.carbon;
        if (band >= 15) return s.black;
        return s.red;
      }
      // Share normals across each continuous stamped panel, but keep sharp panel gaps.
      for (const [from, to] of [
        [0, 3],
        [3, 4],
        [4, 5],
        [5, 6],
        [6, 11],
        [11, 15],
        [15, 16],
        [16, 18],
      ] as const) {
        if (from === 0 && side < 0) continue;
        let start = 0;
        for (let i = 1; i < rows.length; i++) {
          const material = surface(from, offsets[start]!);
          if (i < rows.length - 1 && surface(from, offsets[i]!) === material) continue;
          // Join the centreline so the sky reflection crosses the windscreen continuously.
          const strip = rows.slice(start, i + 1).map((r) => {
            const half = r.slice(from, to + 1);
            if (from !== 0) return half;
            return half
              .slice(1)
              .reverse()
              .map(([x, y, z]): Point => [-x, y, z])
              .concat(half);
          });
          material.grid(strip, side < 0);
          start = i;
        }
      }
      for (const end of [rows[0]!, rows.at(-1)!]) s.red.face(end);
    }
  }

  // Interpolate on the actual bonnet, including the raised front fenders.
  function top(x: number, z: number, lift: number): Point {
    const row = frame(z);
    for (let i = 1; i <= 10; i++) {
      const [a, h] = row[i - 1]!,
        [b, k] = row[i]!;
      if (Math.abs(x) <= b)
        return [x, T.MathUtils.lerp(h, k, (Math.abs(x) - a) / (b - a)) + lift, z];
    }
    return [x, row[10]![1] + lift, z];
  }

  function coachwork(car: T.Group, enamel: (mat: T.MeshPhongMaterial, glass: boolean) => void) {
    const s: Surfaces = {
      red: new Panels(),
      glass: new Panels(),
      black: new Panels(),
      carbon: new Panels(),
      metal: new Panels(),
      rear: new Panels(),
      white: new Panels(),
      brake: new Panels(),
    };
    shell(s);
    addAerodynamics(s, top);
    addLighting(s, top);
    const paint = new T.MeshPhongMaterial({ color: 0xe11615 });
    const glass = new T.MeshPhongMaterial({ color: 0x091520 });
    enamel(paint, false);
    enamel(glass, true);
    s.red.finish(car, "Sculpted body", paint);
    s.glass.finish(car, "Canopy", glass);
    s.black.finish(
      car,
      "Intakes and liners",
      new T.MeshPhongMaterial({ color: 0x080c13, shininess: 6, specular: 0x090a0b }),
    );
    s.carbon.finish(
      car,
      "Aero package",
      new T.MeshPhongMaterial({
        color: 0x343c47,
        emissive: 0x10151c,
        specular: 0x545862,
        shininess: 58,
      }),
    );
    s.metal.finish(
      car,
      "Machined accents",
      new T.MeshPhongMaterial({ color: 0x88939e, specular: 0xffffff, shininess: 64 }),
    );
    s.white.finish(
      car,
      "Daytime running lights",
      new T.MeshBasicMaterial({ color: 0xe2f6ff, toneMapped: false }),
    );
    s.rear.finish(
      car,
      "Tail light blades",
      new T.MeshBasicMaterial({ color: 0xff2019, toneMapped: false }),
    );
    const brake = new T.MeshBasicMaterial({ color: 0x9e1015, toneMapped: false });
    s.brake.finish(car, "Stop lights", brake);
    return (braking: boolean) => brake.color.setHex(braking ? 0xff4430 : 0x9e1015);
  }

  // Model one wheel with +X facing out, then rotate the whole assembly for the other side.
  // Dimensions in the profiles below are millimetres until the final merge.
  const tau = Math.PI * 2;
  const graphite = 0x242933,
    alloy = 0xc8d1d8,
    shadow = 0x10141a;
  type Profile = [axial: number, radius: number, color: number][];

  function lathe(profile: Profile, segments = 48) {
    const points = profile.map(([x, r]) => new T.Vector2(r, x));
    const g = new T.LatheGeometry(points, segments).rotateZ(-Math.PI / 2);
    const shades = profile.flatMap(([, , color]) => new T.Color(color).toArray());
    g.setAttribute(
      "color",
      new T.Float32BufferAttribute(
        Array(segments + 1)
          .fill(shades)
          .flat(),
        3,
      ),
    );
    return g;
  }

  function tire() {
    const rubber = 0x20232a,
      wall = 0x191c22,
      groove = 0x090b0e;
    const profile: Profile = [
      [-107, 270, wall],
      [-127, 308, wall],
      [-124, 342, rubber],
      [-115, 362, rubber],
      [-98, 370, rubber],
    ];
    for (const x of [-58, 0, 58]) {
      profile.push(
        [x - 5, 370, rubber],
        [x - 3, 363, groove],
        [x + 3, 363, groove],
        [x + 5, 370, rubber],
      );
    }
    profile.push(
      [98, 370, rubber],
      [115, 362, rubber],
      [124, 342, wall],
      [126, 337, wall],
      [127, 334, 0x30333a],
      [126, 331, wall],
      [125, 301, wall],
      [123, 297, 0x393c40],
      [120, 290, groove],
      [116, 271, wall],
    );
    const parts = new Parts();
    parts.pieces.push(lathe(profile));
    // Follow the flat facets of each shoulder so the swept cuts stay inside the tread radius.
    const vertices: number[] = [],
      indices: number[] = [];
    for (const side of [-1, 1]) {
      const start = vertices.length / 3;
      for (const [x, radius, sweep] of [
        [65, 370, 0.3],
        [98, 370, 0.58],
        [115, 362, 0.78],
      ] as const) {
        for (const t of [sweep - side * 0.05, sweep + side * 0.05]) {
          const r = radius + 0.45;
          vertices.push(
            side * x,
            -t * r * Math.sin(tau / 48),
            r * (1 - t + t * Math.cos(tau / 48)),
          );
        }
      }
      for (const a of [start, start + 2]) indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    const cuts = new T.BufferGeometry();
    cuts.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    cuts.setIndex(indices);
    cuts.computeVertexNormals();
    parts.add(cuts, groove, 48);
    return parts.merge();
  }

  // Extrude an outline in the YZ plane, keeping a flat machined face and bevelled edges.
  function casting(points: [number, number][], x: number, depth: number, bevel: number) {
    const shape = new T.Shape(points.map(([y, z]) => new T.Vector2(-z, y)));
    return new T.ExtrudeGeometry(shape, {
      depth,
      bevelSegments: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
    })
      .rotateY(Math.PI / 2)
      .translate(x, 0, 0);
  }

  function cylinder(radius: number, x: number, depth: number, segments = 24) {
    return new T.CylinderGeometry(radius, radius, depth, segments)
      .rotateZ(-Math.PI / 2)
      .translate(x, 0, 0);
  }

  class Parts {
    pieces: T.BufferGeometry[] = [];

    add(g: T.BufferGeometry, color: number, copies = 1) {
      const count = g.getAttribute("position").count;
      const c = new T.Color(color);
      const colors = new T.BufferAttribute(new Float32Array(3 * count), 3);
      for (let i = 0; i < count; i++) colors.setXYZ(i, c.r, c.g, c.b);
      g.setAttribute("color", colors);
      if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i));
      this.pieces.push(g);
      for (let i = 1; i < copies; i++) this.pieces.push(g.clone().rotateX((i * tau) / copies));
    }

    merge() {
      for (const geometry of this.pieces) geometry.deleteAttribute("uv");
      return mergeGeometries(this.pieces);
    }
  }

  function rotor(parts: Parts) {
    // Twin friction plates leave an open air channel with angled vanes between them.
    for (const x of [31, 47]) {
      parts.pieces.push(
        lathe(
          [
            [x, 107, graphite],
            [x, 205, 0x40464d],
            [x + 7, 205, 0x878e92],
            [x + 7, 199, 0x60676d],
            [x + 7, 118, 0x80868b],
            [x + 7, 107, graphite],
          ],
          36,
        ),
      );
    }
    parts.add(new T.BoxGeometry(9, 54, 6).rotateX(0.3).translate(42.5, 175, 0), graphite, 24);
    for (let i = 0; i < 3; i++) {
      const hole = new T.CircleGeometry(5, 7).rotateY(Math.PI / 2);
      parts.add(hole.translate(54.8, 137 + i * 25, 0).rotateX(i * 0.065), shadow, 18);
    }
    parts.add(cylinder(112, 37, 43, 32), 0x383e45);
  }

  function rim() {
    const parts = new Parts();
    parts.pieces.push(
      lathe([
        [-115, 277, graphite],
        [116, 278, graphite],
        [122, 275, alloy],
        [123, 267, 0xe2e7e9],
        [118, 261, 0x646d75],
        [111, 258, graphite],
        [106, 258, 0x9098a0],
        [100, 258, graphite],
        [33, 258, shadow],
        [-112, 258, graphite],
        [-115, 277, graphite],
      ]),
    );
    rotor(parts);

    // Both branches taper into the barrel. The shaft sits deeper than the tips.
    const rake = new T.Matrix4().makeShear(0, 0, 0.115, 0, 0, 0);
    const fork = casting(
      [
        [43, -25],
        [104, -26],
        [244, -103],
        [252, -74],
        [135, 0],
        [252, 74],
        [244, 103],
        [104, 26],
        [43, 25],
      ],
      72,
      17,
      4,
    );
    parts.add(fork.applyMatrix4(rake), graphite, 5);
    const face = casting(
      [
        [50, -13],
        [108, -17],
        [246, -92],
        [250, -81],
        [127, 0],
        [250, 81],
        [246, 92],
        [108, 17],
        [50, 13],
      ],
      93,
      1,
      1,
    );
    parts.add(face.applyMatrix4(rake), alloy, 5);
    parts.add(cylinder(74, 76, 41, 32), graphite);
    parts.add(cylinder(31, 99, 8), alloy);
    parts.add(cylinder(26, 104, 5), shadow);
    parts.add(
      cylinder(10, 101, 12, 6)
        .translate(0, 54, 0)
        .rotateX(Math.PI / 5),
      0x969fa8,
      5,
    );
    return parts.merge();
  }

  function caliper() {
    const parts = new Parts();
    const yellow = 0xffca06;
    parts.add(
      casting(
        [
          [153, -66],
          [165, -91],
          [191, -91],
          [217, -52],
          [224, 0],
          [217, 52],
          [191, 91],
          [165, 91],
          [153, 66],
        ],
        60,
        11,
        5,
      ),
      yellow,
    );
    parts.add(
      casting(
        [
          [209, -48],
          [218, -43],
          [224, 0],
          [218, 43],
          [209, 48],
        ],
        23,
        38,
        2,
      ),
      0xe39800,
    );
    for (const s of [-1, 1]) {
      parts.add(cylinder(6, 76, 3, 6).translate(0, 179, s * 68), graphite);
      parts.add(new T.BoxGeometry(4, 5, 63).translate(76, 188 + s * 6, 0), 0x453315);
    }
    return parts.merge();
  }

  function createSportWheels(car: T.Group) {
    function batch(name: string, geometry: T.BufferGeometry, specular: number, shininess: number) {
      const mat = new T.MeshPhongMaterial({ vertexColors: true, specular, shininess });
      const mesh = new T.InstancedMesh(geometry.scale(0.001, 0.001, 0.001), mat, 4);
      mesh.name = name;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.receiveShadow = true;
      // Enclose all steering angles without rebuilding the instanced bounds each frame.
      mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.37, 0), 2.1);
      car.add(mesh);
      return mesh;
    }
    const tires = batch("Sport tires", tire(), 0x121214, 12);
    const rims = batch("Sport rims and rotors", rim(), 0x9cabb6, 74);
    const brakes = batch("Sport calipers", caliper(), 0x6b6654, 38);
    tires.castShadow = rims.castShadow = true;
    const mount = new T.Object3D();
    let lastRotation = NaN,
      lastSteer = NaN;
    function update(rotation: number, steer: number) {
      if (rotation === lastRotation && steer === lastSteer) return;
      for (let i = 0; i < 4; i++) {
        const front = i < 2;
        const side = i % 2 ? 1 : -1;
        const yaw = (side < 0 ? Math.PI : 0) - (front ? steer * 0.43 : 0);
        mount.position.set(side * 0.866, 0.37, front ? -1.42 : 1.4);
        mount.scale.x = front ? 1 : 282 / 254;
        mount.rotation.set(-rotation * side, yaw, 0, "YXZ");
        mount.updateMatrix();
        tires.setMatrixAt(i, mount.matrix);
        rims.setMatrixAt(i, mount.matrix);
        if (steer !== lastSteer) {
          // Calipers face the middle of the car and steer with the hub, without rolling.
          mount.rotation.x = side * (front ? 1.8 : -1.8);
          mount.updateMatrix();
          brakes.setMatrixAt(i, mount.matrix);
        }
      }
      tires.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true;
      if (steer !== lastSteer) brakes.instanceMatrix.needsUpdate = true;
      lastRotation = rotation;
      lastSteer = steer;
    }
    update(0, 0);
    return update;
  }

  return { coachwork, createSportWheels };
}
