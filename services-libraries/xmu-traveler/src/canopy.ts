import * as T from "three";
// Adapted from Siming’s ram-air wing for independent traveler rigs.

const cells = 16,
  ribs = 4;
const sections = [0, 0.055, 0.16, 0.31, 0.5, 0.68, 0.82, 0.94, 1];
const orange = 0xf35425,
  ocean = 0x281a53;

// An egret on an indigo wing, with rescue-orange tips and reinforced seam tapes.
// One local texture wraps both skins, keeping the wing to a single draw call.
function sailcloth() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, 384);
  sky.addColorStop(0, "#49dafa");
  sky.addColorStop(0.54, "#5350bd");
  sky.addColorStop(1, "#312268");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 384);
  ctx.translate(512, 0);
  function paint(color: string, path: string) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    paint("#fff7da", "M334 0H512V384H92Q290 260 334 0");
    paint("#ffb32c", "M360 0H512V384H128Q315 256 360 0");
    paint("#fc5120", "M406 0H512V384H204Q365 282 406 0");
    paint("#28194a", "M484 0H512V384H394Q455 263 484 0");
    ctx.restore();
  }
  paint("#fffff6", "M-263 153Q-91 90 0 211Q91 90 263 153Q119 148 0 295Q-119 148 -263 153");
  ctx.fillStyle = "#21154472";
  for (let i = -8; i <= 8; i++) ctx.fillRect(i * 64 - 1, 0, 2, 384);
  ctx.fillStyle = "#ffffff6a";
  for (let i = -8; i <= 8; i++) ctx.fillRect(i * 64 + 1, 0, 1, 384);
  ctx.fillStyle = "#122740";
  ctx.fillRect(-512, 0, 1024, 13);
  ctx.fillRect(-512, 372, 1024, 12);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Each rib runs from a dark, open intake to a thin trailing edge. Upper and lower
// skins share their seams but billow separately across each inflated cell.
function wing() {
  const xyz: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const anchors: { side: number; vertex: number; aft: boolean }[] = [];
  const row = sections.length,
    surface = row * (ribs + 1);
  function quad(a: number, b: number, c: number, d: number) {
    indices.push(a, b, c, a, c, d);
  }
  for (let i = 0; i < cells; i++) {
    const base = xyz.length / 3;
    for (const lower of [false, true]) {
      for (let j = 0; j <= ribs; j++) {
        const u = (i + j / ribs) / (cells / 2) - 1;
        const a = 0.99 * u;
        const puff = Math.sin((Math.PI * j) / ribs);
        for (const [k, v] of sections.entries()) {
          const profile = Math.sin(Math.PI * v);
          const fullness = (1 - v) * (0.8 + 1.8 * profile);
          const thickness = (lower ? -0.064 : 0.103) * fullness * (1 + 0.55 * puff);
          const x = (3.04 + thickness) * Math.sin(a);
          const y = 1.25 + (2.89 + thickness) * Math.cos(a) + 0.128 * profile - 0.12 * v;
          const z = (v - 0.5) * (2.13 - 0.57 * u * u) + 0.36 * u * u;
          const vertex = xyz.length / 3;
          xyz.push(x, y, z);
          uv.push((u + 1) / 2, 1 - v);
          const shade = (0.72 + 0.28 * puff) * (lower ? 0.85 : 1) * (k === 1 ? 0.18 : 1);
          colors.push(shade, shade, shade);
          if (j && k) {
            const d = vertex - row - 1;
            if (lower) quad(d, d + row, vertex, d + 1);
            else quad(d, d + 1, vertex, d + row);
          }
          if (lower && j === 0 && i % 2 === 1 && (k === 2 || k === 6))
            anchors.push({ side: Math.sign(u), vertex, aft: k === 6 });
        }
      }
    }
    // Recess the lining behind the inlet lip. Each cell has a separate rib wall.
    for (let j = 0; j < ribs; j++) {
      const a = base + j * row + 1;
      quad(a, a + row, a + row + surface, a + surface);
    }
    for (const j of i === cells - 1 ? [0, ribs] : [0]) {
      for (let k = 1; k < row; k++) {
        const a = base + j * row + k;
        quad(a - 1, a, a + surface, a + surface - 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  const position = new T.Float32BufferAttribute(xyz, 3);
  position.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const fabric = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      map: sailcloth(),
      vertexColors: true,
      roughness: 0.87,
    }),
  );
  fabric.name = "Lanyu · ram-air canopy";
  fabric.castShadow = true;
  fabric.frustumCulled = false;
  let previous = -1,
    oldFlare = -1;
  function deploy(open: number, flare: number) {
    if (open === previous && Math.abs(oldFlare - flare) < 0.01) return;
    previous = open;
    oldFlare = flare;
    // Inflate the centre above the pack first, leaving the tips trailing and pleated.
    const lift = T.MathUtils.smoothstep(open, 0, 0.78);
    const fold = 1 - open;
    for (let j = 0; j < position.count; j++) {
      const x = xyz[3 * j]!,
        y = xyz[3 * j + 1]!,
        z = xyz[3 * j + 2]!;
      const v = sections[j % row]!;
      const tip = (x * x) / 6.5;
      const pleat = Math.cos(x * 18) * fold;
      position.setXYZ(
        j,
        x * (0.045 + 0.955 * open),
        1.33 +
          lift * (y - 1.33 - tip * fold * 1.1) +
          0.055 * pleat +
          flare * (0.095 - v * v * 0.34),
        (0.35 + 0.36 * lift) * fold + z * (0.06 + 0.94 * open) + 0.045 * pleat,
      );
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { fabric, deploy, position, anchors };
}

export type Harness = { shoulder: T.Vector3; grip: T.Vector3 }[];

// Both risers attach to the moving shoulders. Brake lines pass through the hands.
// All webbing and suspension lines share one dynamic instanced mesh.
function suspension() {
  const mesh = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 5, 1, true),
    new T.MeshLambertMaterial(),
    64,
  );
  mesh.name = "Lanyu · lines and risers";
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const node = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    delta = new T.Vector3();
  const shade = new T.Color();
  function cord(a: T.Vector3, b: T.Vector3, radius: number, color: number) {
    delta.subVectors(b, a);
    const length = delta.length();
    if (length < 0.001) return;
    node.position.lerpVectors(a, b, 0.5);
    node.scale.set(radius, length, radius);
    node.quaternion.setFromUnitVectors(up, delta.multiplyScalar(1 / length));
    node.updateMatrix();
    mesh.setMatrixAt(mesh.count, node.matrix);
    mesh.setColorAt(mesh.count++, shade.setHex(color));
  }
  return { mesh, cord };
}

export function parachute() {
  const { fabric, deploy, position, anchors } = wing();
  const { mesh, cord } = suspension();
  const root = new T.Group();
  root.name = "Ram-air parachute";
  root.add(fabric, mesh);
  root.visible = false;
  const end = new T.Vector3(),
    mid = new T.Vector3(),
    riser = new T.Vector3();
  function update(
    straps: Harness,
    open: number,
    right: number,
    forward: number,
    flare: number,
    time: number,
    reduced: boolean,
  ) {
    deploy(open, flare);
    // Match a bank to the actual brake input. In reduced motion mode only
    // the opening wing and the pilot's adjustments need to move.
    const ripple = reduced ? 0 : 0.025 * Math.sin(time * 1.56);
    fabric.rotation.set(
      open * (ripple - forward * 0.1 + flare * 0.095),
      0,
      open * (ripple - right * 0.19),
    );
    fabric.position.z = open * forward * 0.13;
    fabric.updateMatrix();
    mesh.count = 0;
    for (let i = 0; i < straps.length; i++) {
      const strap = straps[i]!,
        side = i ? 1 : -1;
      const brake = T.MathUtils.clamp(side * right - forward, 0, 1);
      riser.set(
        side * (0.15 + open * 0.19),
        1.34 + 0.55 * open - 0.19 * brake,
        0.33 * (1 - open) - 0.08 * open,
      );
      cord(strap.shoulder, riser, 0.022, ocean);
      cord(strap.grip, riser, 0.012, orange);
      for (const a of anchors) {
        if (a.side !== side) continue;
        end.fromBufferAttribute(position, a.vertex).applyMatrix4(fabric.matrix);
        mid.lerpVectors(riser, end, 0.52);
        mid.y -= 0.32 * (1 - open);
        mid.z += 0.2 * (1 - open);
        const color = a.aft ? 0x17323c : 0x42556a;
        cord(riser, mid, 0.007, color);
        cord(mid, end, 0.007, color);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }
  return { root, update };
}
