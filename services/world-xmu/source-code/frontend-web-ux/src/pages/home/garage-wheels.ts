import * as T from "three";
import type { Design } from "./garage-design";
import { ink, mix, rubber, steel, Surface, type Point3 } from "./garage-panels";

// One wheel in local coordinates. +X is the outside and the origin is
// the axle centre. Use the same radius for the sidewall, hub and road speed.
function wheel(d: Design, width: number) {
  const { radius: r, accent, spokes, rim } = d;
  const s = new Surface(),
    outer = width / 2;
  const face = (x: number, rad: number, angle: number): Point3 => [
    x,
    rad * r * Math.cos(angle),
    rad * r * Math.sin(angle),
  ];
  function arc(color: number, contour: [x: number, rad: number][], steps = 32) {
    s.grid(color, steps, contour.length - 1, (u, _, __, j) => {
      const [x, rad] = contour[j]!;
      return face(x * outer, rad, u * 2 * Math.PI);
    });
  }
  // Square tread shoulders, grooved contact patch, inset rotor and lip.
  arc(0x191d23, [
    [-0.98, 0.62],
    [-1, 0.86],
    [-0.86, 0.975],
    [-0.71, 1],
    [0.71, 1],
    [0.86, 0.975],
    [1, 0.86],
    [0.99, 0.731],
  ]);
  arc(
    0x131a23,
    [
      [-1, 0.62],
      [-0.92, 0.001],
    ],
    20,
  );
  for (const x of [-0.36, 0.36])
    arc(ink, [
      [x - 0.054, 1.002],
      [x + 0.054, 1.002],
    ]);
  arc(0x303541, [
    [0.98, 0.742],
    [0.985, 0.702],
    [0.4, 0.681],
    [0.4, 0.001],
  ]);
  arc(steel, [
    [0.948, 0.748],
    [0.979, 0.727],
    [0.943, 0.698],
  ]);
  arc(
    0x646974,
    [
      [0.667, 0.558],
      [0.669, 0.161],
    ],
    24,
  );
  arc(
    0x343f4e,
    [
      [0.82, 0.224],
      [0.839, 0.001],
    ],
    16,
  );
  const wire = rim === "wire",
    fan = rim === "fan",
    disc = rim === "disc",
    blade = rim === "blade";
  const metal = accent === 0x303844 ? 0x708091 : accent;
  for (let i = 0; i < spokes; i++) {
    const a = (i * 2 * Math.PI) / spokes;
    for (const branch of rim === "split" || wire ? [-1, 1] : [0]) {
      const width =
        ((wire ? 0.054 : fan ? 0.36 : disc ? 0.78 : blade ? 0.51 : 0.219) * Math.PI) / spokes;
      const sweep = ((blade ? 0.63 : fan ? 0.46 : disc ? 0.22 : 0) * Math.PI) / spokes;
      const point = (u: number, v: number, depth = 0): Point3 => {
        const spread = (wire ? 0.99 : 0.486) * branch * (Math.PI / spokes) * v;
        const turn =
          a + spread + sweep * v + (u * 2 - 1) * width * (disc || fan ? 1 : 1.28 - 0.773 * v);
        return face(
          outer * (0.864 + 0.101 * v + 0.068 * Math.sin(u * Math.PI) + depth),
          mix(0.137, 0.716, v),
          turn,
        );
      };
      s.grid(metal, 2, 2, (u, v) => point(u, v));
      s.grid(rubber, 1, 2, (u, v) => point(0, v, -u * 0.13));
      if (blade || disc || fan) s.grid(steel, 1, 2, (u, v) => point(0.852 + 0.148 * u, v, 0.02));
    }
    const hole = a + 0.12;
    s.grid(0x353842, 1, 1, (u, v) => face(0.676 * outer, 0.43 + 0.06 * v, hole + 0.088 * u));
  }
  arc(
    metal,
    [
      [0.79, 0.153],
      [1, 0.143],
      [1, 0.11],
    ],
    16,
  );
  arc(
    d.electric ? 0x2063b6 : ink,
    [
      [1, 0.11],
      [1.02, 0.001],
    ],
    16,
  );
  return s.geometry();
}

export function runningGear(d: Design, car: T.Group) {
  const width = d.four ? 0.234 : d.flare > 0.12 ? 0.273 : 0.246;
  const offset = d.width * 0.5 - width * 0.5 - 0.029;
  const wheels = new T.InstancedMesh(
    wheel(d, width),
    new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      specular: 0x52585e,
      shininess: 51,
    }),
    4,
  );
  wheels.name = "Road wheels";
  wheels.castShadow = wheels.receiveShadow = true;
  wheels.boundingSphere = new T.Sphere(new T.Vector3(0, d.radius, 0), d.length * 0.55);
  wheels.instanceMatrix.setUsage(T.DynamicDrawUsage);
  car.add(wheels);
  const hub = new T.Object3D();
  let lastRoll = NaN,
    lastSteer = NaN;
  function turnWheels(roll: number, steer: number) {
    if (lastRoll === roll && lastSteer === steer) return;
    for (let i = 0; i < 4; i++) {
      const front = i < 2,
        side = i % 2 ? 1 : -1;
      hub.position.set(side * offset, d.radius, ((front ? d.front : d.rear) - 0.5) * d.length);
      hub.rotation.set(
        (-roll * side * 0.37) / d.radius,
        (side < 0 ? Math.PI : 0) - (front ? steer * 0.43 : 0),
        0,
        "YXZ",
      );
      hub.updateMatrix();
      wheels.setMatrixAt(i, hub.matrix);
    }
    wheels.instanceMatrix.needsUpdate = true;
    lastRoll = roll;
    lastSteer = steer;
  }
  turnWheels(0, 0);
  return turnWheels;
}
