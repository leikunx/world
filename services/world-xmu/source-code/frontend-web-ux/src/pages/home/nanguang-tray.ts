import {
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Path,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Scene,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { NanguangStation } from "./nanguang-stations";

type Meal = NanguangStation["name"];

function roundedRectangle<T extends Path>(path: T, w: number, d: number, r: number) {
  const x = w / 2;
  const z = d / 2;
  path.moveTo(-x + r, -z);
  path.lineTo(x - r, -z);
  path.quadraticCurveTo(x, -z, x, -z + r);
  path.lineTo(x, z - r);
  path.quadraticCurveTo(x, z, x - r, z);
  path.lineTo(-x + r, z);
  path.quadraticCurveTo(-x, z, -x, z - r);
  path.lineTo(-x, -z + r);
  path.quadraticCurveTo(-x, -z, -x + r, -z);
  return path;
}

function trayGeometry(meal: Meal, eaten: boolean) {
  const parts: BufferGeometry[] = [];
  const color = new Color();
  function add(geometry: BufferGeometry, tint: string) {
    color.set(tint);
    const count = geometry.getAttribute("position").count;
    if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, i) => i));
    geometry.deleteAttribute("uv");
    const rgb = new Float32Array(count * 3);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    geometry.setAttribute("color", new Float32BufferAttribute(rgb, 3));
    parts.push(geometry);
  }

  function extrude(shape: Shape, height: number, y = 0) {
    return new ExtrudeGeometry(shape, {
      bevelEnabled: false,
      curveSegments: 5,
      depth: height,
      steps: 1,
    })
      .rotateX(-Math.PI / 2)
      .translate(0, y, 0);
  }

  function ellipsoid(
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    tint: string,
    yaw = 0,
  ) {
    add(new IcosahedronGeometry(1, 1).scale(sx, sy, sz).rotateY(yaw).translate(x, y, z), tint);
  }

  function bowl(x: number, z: number, radius: number, height: number) {
    const points = [
      [0, 0],
      [0.42, 0],
      [0.49, 0.09],
      [0.65, 0.24],
      [0.84, 0.52],
      [0.97, 0.83],
      [1, 0.96],
      [0.974, 1],
      [0.925, 0.94],
      [0.88, 0.78],
      [0.73, 0.48],
      [0.52, 0.2],
      [0, 0.15],
    ].map(([r, h]) => new Vector2(r! * radius, h! * height));
    add(new LatheGeometry(points, 32).translate(x, 0.016, z), "#f7f1dd");
    add(
      new TorusGeometry(radius * 0.98, 0.0024, 5, 32)
        .rotateX(-Math.PI / 2)
        .translate(x, 0.014 + height, z),
      "#426c75",
    );
  }

  const tray = roundedRectangle(new Shape(), 0.43, 0.32, 0.028);
  add(extrude(tray, 0.016), "#314746");
  const rim = roundedRectangle(new Shape(), 0.43, 0.32, 0.028);
  rim.holes.push(roundedRectangle(new Path(), 0.409, 0.299, 0.022));
  add(extrude(rim, 0.012, 0.016), "#56706b");

  // The visual portions illustrate the game's category samples.
  const noodles = meal === "面食";
  const soup = meal === "汤品";
  const pastry = meal === "早点" || meal === "糕点";
  const main = -0.054;
  const far = -0.026;
  bowl(main, far, 0.098, noodles || soup ? 0.082 : 0.058);
  bowl(0.103, -0.021, 0.057, 0.036);

  for (const z of [0.104, 0.118]) {
    add(
      new CylinderGeometry(0.0029, 0.0046, 0.247, 8)
        .rotateZ(-Math.PI / 2)
        .rotateY(-0.065)
        .translate(-0.017, 0.023, z),
      "#86502d",
    );
  }
  add(
    new SphereGeometry(1, 14, 8)
      .scale(0.017, 0.006, 0.024)
      .rotateY(-0.18)
      .translate(0.174, 0.027, -0.066),
    "#ccd3ce",
  );
  add(
    new CylinderGeometry(0.0046, 0.0038, 0.105, 8)
      .rotateX(Math.PI / 2)
      .rotateY(-0.1)
      .translate(0.181, 0.024, -0.002),
    "#bac6c1",
  );

  if (!eaten && (noodles || soup)) {
    add(new CylinderGeometry(0.084, 0.079, 0.014, 32).translate(main, 0.074, far), "#a25c32");
    if (noodles) {
      const noodleColors = ["#f5c568", "#f8dc8f", "#e6aa4b"];
      for (let i = 0; i < 12; i++) {
        const radius = 0.018 + i * 0.0048;
        const points = Array.from({ length: 11 }, (_, j) => {
          const angle = i * 2.4 + j * 0.45;
          const bend = radius + 0.006 * Math.sin(j * 0.81 + i);
          return new Vector3(
            main + bend * Math.cos(angle),
            0.089 + 0.007 * Math.sin(j * 0.58 + i * 0.7),
            far + bend * Math.sin(angle),
          );
        });
        add(new TubeGeometry(new CatmullRomCurve3(points), 19, 0.0033, 5), noodleColors[i % 3]!);
      }
    }
    for (const [x, z, turn] of [
      [-0.041, 0.021, 1.2],
      [0.025, -0.048, 0.84],
      [0.041, 0.027, 2.6],
      [0.012, 0.006, 0.34],
    ] as const) {
      ellipsoid(main + x, 0.098, far + z, 0.021, 0.006, 0.009, "#598a43", turn);
    }
  } else if (!eaten && pastry) {
    for (let i = 0; i < 3; i++) {
      const angle = i * 2.09;
      ellipsoid(
        main + 0.035 * Math.cos(angle),
        0.065,
        far + 0.035 * Math.sin(angle),
        0.031,
        0.022,
        0.031,
        meal === "早点" ? "#e6ccaa" : "#c58a55",
        angle,
      );
    }
  } else if (!eaten) {
    add(
      new SphereGeometry(1, 24, 12).scale(0.072, 0.046, 0.068).translate(main, 0.052, far),
      "#f0e5c4",
    );
    for (let i = 0; i < 28; i++) {
      const turn = i * 2.4;
      const offset = Math.sqrt(i / 28);
      ellipsoid(
        main + 0.063 * offset * Math.cos(turn),
        0.053 + 0.044 * Math.sqrt(1 - offset * offset),
        far + 0.059 * offset * Math.sin(turn),
        0.008,
        0.0036,
        0.0048,
        i % 3 === 0 ? "#fff3d1" : "#e5d5b1",
        turn,
      );
    }
  }
  if (!eaten) {
    for (let i = 0; i < 11; i++) {
      const turn = i * 2.4;
      const offset = Math.sqrt(i / 11) * 0.035;
      const x = 0.103 + offset * Math.cos(turn);
      const z = -0.021 + offset * Math.sin(turn);
      ellipsoid(
        x,
        0.052 + 0.006 * Math.sin(i),
        z,
        0.016,
        0.008,
        0.009,
        ["#6c983d", "#3e793e", "#d37b39", "#97a749"][i % 4]!,
        turn,
      );
    }
  }

  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createNanguangTray(scene: Pick<Scene, "add">, meal: Meal) {
  const material = new MeshStandardMaterial({ roughness: 0.62, vertexColors: true });
  const mesh = new Mesh(trayGeometry(meal, false), material);
  mesh.name = "南光餐厅托盘";
  scene.add(mesh);
  let current = meal;
  let finished = false;
  function portion(next: Meal, eaten: boolean) {
    if (next === current && eaten === finished) return;
    const previous = mesh.geometry;
    mesh.geometry = trayGeometry(next, eaten);
    previous.dispose();
    current = next;
    finished = eaten;
  }
  return { mesh, portion };
}
