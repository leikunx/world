import * as T from "three";

const coats = [
  [0xd85e33, 0xae3e38],
  [0xe78039, 0xa04739],
  [0xd96358, 0xa14357],
  [0xcf5234, 0x923d39],
  [0xde7c4d, 0xa9514c],
] as const;

function brush(colour: number, roughness = 0.82) {
  return new T.MeshStandardMaterial({ color: colour, roughness });
}

function taperedTail(coat: number, tip: number) {
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0),
    new T.Vector3(0.23, 0.1, -0.15),
    new T.Vector3(0.51, 0.24, -0.2),
    new T.Vector3(0.61, 0.41, -0.1),
    new T.Vector3(0.49, 0.56, 0.07),
  ]);
  const rows = 18,
    sides = 10;
  const frames = path.computeFrenetFrames(rows, false);
  const positions: number[] = [],
    colours: number[] = [],
    indices: number[] = [];
  const colour = new T.Color(),
    base = new T.Color(coat),
    end = new T.Color(tip);
  const point = new T.Vector3(),
    vertex = new T.Vector3();
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const radius = 0.016 + (1 - t) * 0.049 + 0.195 * Math.sin(t ** 0.8 * Math.PI);
    path.getPointAt(t, point);
    colour.copy(base).lerp(end, T.MathUtils.smoothstep(t, 0.63, 0.79));
    for (let side = 0; side < sides; side++) {
      const angle = (side / sides) * Math.PI * 2;
      vertex
        .copy(point)
        .addScaledVector(frames.normals[row]!, Math.cos(angle) * radius)
        .addScaledVector(frames.binormals[row]!, Math.sin(angle) * radius);
      positions.push(vertex.x, vertex.y, vertex.z);
      colours.push(colour.r, colour.g, colour.b);
      if (row === rows) continue;
      const a = row * sides + side,
        b = row * sides + ((side + 1) % sides);
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 }));
}

export function foxFigure(index: number) {
  const [orange, red] = coats[index] ?? coats[0];
  const cream = 0xffd8a6;
  const fur = brush(orange),
    shade = brush(red),
    bib = brush(cream);
  const rose = brush(0xf68f81),
    ink = brush(0x302122, 0.3);
  const gleam = new T.MeshBasicMaterial({ color: 0xfff4d9 });
  const gold = new T.MeshBasicMaterial({ color: 0xffd997 });
  const sphere = new T.SphereGeometry(1, 14, 10);
  const group = new T.Group();
  const body = new T.Group();
  group.add(body);
  function oval(
    parent: T.Object3D,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
  ) {
    const mesh = new T.Mesh(sphere, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  }
  const contact = new T.Mesh(
    new T.CircleGeometry(0.53, 20),
    new T.MeshBasicMaterial({
      color: 0x43322b,
      opacity: 0.22,
      transparent: true,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(0.055, -0.006, -0.115);
  contact.scale.y = 0.72;
  group.add(contact);

  oval(body, fur, 0, 0.27, -0.115, 0.25, 0.255, 0.39);
  oval(body, bib, 0, 0.292, 0.127, 0.157, 0.233, 0.177);
  for (const side of [-1, 1]) {
    oval(body, fur, side * 0.18, 0.142, -0.17, 0.133, 0.149, 0.24);
    oval(body, shade, side * 0.115, 0.082, 0.22, 0.083, 0.085, 0.128);
  }
  const tail = taperedTail(orange, cream);
  tail.position.set(0.11, 0.115, -0.28);
  body.add(tail);
  const head = new T.Group();
  head.position.set(0, 0.57, 0.13);
  body.add(head);
  oval(head, fur, 0, 0, 0, 0.252, 0.232, 0.232);
  oval(head, bib, 0, -0.105, 0.062, 0.206, 0.118, 0.187);

  const earOutline = new T.Shape();
  earOutline.moveTo(-0.115, 0);
  earOutline.quadraticCurveTo(-0.13, 0.14, -0.072, 0.35);
  earOutline.quadraticCurveTo(0.055, 0.29, 0.13, 0.038);
  earOutline.quadraticCurveTo(0.056, -0.05, -0.115, 0);
  const earGeometry = new T.ExtrudeGeometry(earOutline, {
    depth: 0.075,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 2,
    curveSegments: 8,
  });
  for (const side of [-1, 1]) {
    const ear = new T.Mesh(earGeometry, fur);
    ear.position.set(side * 0.156, 0.115, -0.03);
    ear.scale.x = -side;
    ear.rotation.z = -side * 0.16;
    head.add(ear);
    const centre = new T.Mesh(earGeometry, rose);
    centre.scale.set(0.67, 0.73, 0.17);
    centre.position.set(0, 0.024, 0.098);
    ear.add(centre);
    oval(head, bib, side * 0.088, -0.072, 0.179, 0.103, 0.069, 0.095);
    const eye = oval(head, ink, side * 0.103, 0.042, 0.203, 0.032, 0.048, 0.028);
    eye.rotation.y = side * 0.32;
    oval(head, gleam, side * 0.103 - 0.008, 0.056, 0.225, 0.01, 0.012, 0.009);
  }
  oval(head, ink, 0, -0.065, 0.274, 0.041, 0.03, 0.027);
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 0.4;
    const petal = oval(
      head,
      rose,
      -0.142 + Math.cos(angle) * 0.052,
      0.161 + Math.sin(angle) * 0.052,
      0.134,
      0.023,
      0.042,
      0.016,
    );
    petal.rotation.z = angle - Math.PI / 2;
  }
  oval(head, gold, -0.142, 0.161, 0.145, 0.02, 0.02, 0.014);
  const anchor = new T.Object3D();
  anchor.position.set(0, 0.53, 0.12);
  body.add(anchor);
  group.name = "Phoenix blossom fox";
  return { group, body, head, tail, anchor };
}

export function foxPetals() {
  const shape = new T.Shape();
  shape.moveTo(0, -0.11);
  shape.bezierCurveTo(-0.08, -0.066, -0.082, 0.076, -0.018, 0.102);
  shape.bezierCurveTo(0.047, 0.131, 0.088, 0.021, 0, -0.11);
  const petals = new T.InstancedMesh(
    new T.ShapeGeometry(shape, 8),
    new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }),
    17,
  );
  const tints = [0xffac73, 0xf86e58, 0xffd67f, 0xe34d48];
  const colour = new T.Color();
  for (let i = 0; i < petals.count; i++) petals.setColorAt(i, colour.set(tints[i % tints.length]!));
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage);
  petals.frustumCulled = false;
  petals.name = "Phoenix blossom petal trail";
  return petals;
}

export function disposeFox(group: T.Group) {
  const geometry = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>();
  group.removeFromParent();
  group.traverse((child) => {
    if (child instanceof T.InstancedMesh) child.dispose();
    if (!(child instanceof T.Mesh)) return;
    geometry.add(child.geometry);
    for (const material of Array.isArray(child.material) ? child.material : [child.material])
      materials.add(material);
  });
  for (const item of geometry) item.dispose();
  for (const item of materials) item.dispose();
}
