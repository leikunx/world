import { palmRows } from "./axis-palms";
import { beds } from "./obstacles";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";

// Low beds keep the open sightline between the south gate and the library.
// Batch by material, share the palm fronds, and render only near the axis.
export function promenade() {
  const group = new T.Group();
  group.name = "南门中轴 · 花木与路牌";
  let seed = 377508;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const parts: T.BufferGeometry[] = [];
  function part(g: T.BufferGeometry, hex: number) {
    const mesh = g.index ? g.toNonIndexed() : g;
    if (mesh !== g) g.dispose();
    const n = mesh.getAttribute("position").count;
    const rgb = new T.BufferAttribute(new Uint8Array(3 * n), 3, true);
    const tint = new T.Color(hex);
    for (let i = 0; i < n; i++) rgb.setXYZ(i, tint.r, tint.g, tint.b);
    mesh.setAttribute("color", rgb);
    mesh.deleteAttribute("uv");
    parts.push(mesh);
  }
  const bedCenters: number[][] = [];
  const palms: number[][] = [];
  for (const { x, z, length: len } of beds) {
    const y = elevation(x, z) + 0.37;
    bedCenters.push([x, y, z, len]);
    part(new T.BoxGeometry(2.05, 0.43, len).translate(x, y + 0.2, z), 0x9e8772);
    part(new T.BoxGeometry(2.23, 0.115, len + 0.16).translate(x, y + 0.45, z), 0xf3dac2);
    part(new T.BoxGeometry(1.88, 0.37, len - 0.32).translate(x, y + 0.64, z), 0x456837);
  }
  for (const side of [-1, 1]) {
    for (let i=0;i<9;i++) random(); // Keep the existing flower-bed seed sequence.
    for (const {x,y,z,h} of palmRows[side < 0 ? 0 : 1]) {

      palms.push([x, y + h, z]);
      part(new T.CylinderGeometry(0.154, 0.265, h, 9).translate(x, y + h / 2, z), 0x94765c);
      part(new T.CylinderGeometry(0.23, 0.174, 1.4, 9).translate(x, y + h - 0.35, z), 0x85954d);
      for (let j = 1.1; j < h - 1.15; j += 0.53)
        part(new T.CylinderGeometry(0.19, 0.25, 0.085, 9).translate(x, y + j, z), 0x6e583f);
    }
    // A narrow inlay leads through the plaza. The central drive stays clear.
    for (const [dx, w] of [
      [3.85, 0.1],
      [4.12, 0.33],
    ])
      part(
        new T.BoxGeometry(w, 0.025, 13.5).translate(
          -50 + side * dx,
          elevation(-50, 350) + 0.372,
          350,
        ),
        0x545a55,
      );
    for (const z of [328, 282, 217]) {
      const x = -50 + Math.min(z - 301, 0) * 0.14 + side * 16,
        y = elevation(x, z);
      part(new T.CylinderGeometry(0.042, 0.071, 7.6, 10).translate(x, y + 3.82, z), 0x594d40);
      part(new T.SphereGeometry(0.105, 12, 6).translate(x, y + 7.66, z), 0xeac373);
      part(new T.BoxGeometry(1.34, 0.059, 0.059).translate(x - side * 0.6, y + 7.31, z), 0x594d40);
      const g = new T.PlaneGeometry(1.07, 3.05, 10, 16),
        pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++)
        pos.setZ(
          i,
          0.094 * Math.sin(pos.getX(i) * 7 + pos.getY(i)) * Math.max(0, 1.5 - pos.getY(i)),
        );
      g.computeVertexNormals();
      part(g.translate(x - side * 0.63, y + 5.72, z), side > 0 ? 0x14615d : 0x973d2c);
      for (let j = 0; j < 3; j++)
        part(
          new T.BoxGeometry(0.42 - 0.066 * j, 0.072, 0.062).translate(
            x - side * 0.63,
            y + 6.58 - j * 0.16,
            z + 0.116,
          ),
          0xffd899,
        );
    }
  }
  const batch = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
  );
  parts.forEach((p) => p.dispose());
  batch.castShadow = batch.receiveShadow = true;
  group.add(batch);
  const leaves = new T.IcosahedronGeometry(1, 1);
  const positions = leaves.getAttribute("position");
  const tint = new T.BufferAttribute(new Float32Array(positions.count * 3), 3);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const jitter = Math.sin(x * 37 + y * 23 + z * 61);
    const light = 0.55 + y * 0.35 + jitter * 0.09;
    tint.setXYZ(i, light, light, light);
    positions.setXYZ(i, x * (1 + jitter * .09), y + jitter * .08, z * (1 + jitter * .08));
  }
  leaves.setAttribute("color", tint);
  const petals: number[] = [];
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * .4;
    const rim = (offset: number, r: number, h: number) =>
      [Math.cos(angle + offset) * r, h, Math.sin(angle + offset) * r];
    const a = rim(-.58,.68,.24), b = rim(.58,.68,.24), c = rim(0,1,.36);
    petals.push(0,0,0,...b,...a,...a,...b,...c);
  }
  const blossom = new T.BufferGeometry();
  blossom.setAttribute("position", new T.Float32BufferAttribute(petals,3));
  blossom.computeVertexNormals();
  const flowers = new T.InstancedMesh(blossom,
    new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.8}),bedCenters.length*90);
  let flowerCount = 0;
  const bushes = new T.InstancedMesh(
    leaves,
    new T.MeshStandardMaterial({ roughness: 1, vertexColors: true }),
    bedCenters.length * 70,
  );
  const obj = new T.Object3D();
  let count = 0;
  for (const [x, y, z, len] of bedCenters)
    for (let i = 0; i < 160; i++) {
      const bloom = i > 69;
      const r = bloom ? 0.045 + random() * 0.059 : 0.25 + random() * 0.28;
      obj.position.set(
        x + (random() - 0.5) * 1.73,
        y + (bloom ? 1.19 : 0.81) + random() * 0.2,
        z + (random() - 0.5) * (len - 0.6),
      );
      obj.rotation.set(random(), random() * 6, random());
      obj.scale.set(r * 1.25, r, r * 1.4);
      obj.updateMatrix();
      const target = bloom ? flowers : bushes;
      const slot = bloom ? flowerCount++ : count++;
      target.setMatrixAt(slot, obj.matrix);
      target.setColorAt(
        slot,
        new T.Color(
          (bloom
            ? [0xb92750, 0xf05b75, 0xff8398, 0xfaabc2]
            : [0x487728, 0x63962b, 0x8fa741, 0x406d38])[Math.floor(random() * 4)],
        ),
      );
    }
  // Shared outer leaves break up the silhouette without one draw call per plant.
  const blades: number[] = [], shades: number[] = [];
  for (let i = 0; i < 144; i++) {
    const y = (i + .5) / 93 - .55;
    const phi = i * 2.399963;
    const r = Math.sqrt(1 - y * y);
    const n = new T.Vector3(r*Math.cos(phi), y, r*Math.sin(phi));
    const side = new T.Vector3(-Math.sin(phi), 0, Math.cos(phi));
    const up = new T.Vector3().crossVectors(side, n);
    const base = n.clone().multiplyScalar(.96 + .065 * Math.sin(i*17)).addScaledVector(up,-.16);
    const tip = base.clone().addScaledVector(n,.13).addScaledVector(up,.36).addScaledVector(side,.11*Math.sin(i*13));
    const middle = base.clone().lerp(tip,.52);
    const ridge = middle.clone().addScaledVector(n,.04);
    const light = .66 + y*.32 + .14*Math.sin(i*41);
    for (const sign of [-1,1]) {
      const edge = middle.clone().addScaledVector(side,sign*.125);
      for (const p of [base,edge,ridge,ridge,edge,tip]) {
        blades.push(p.x,p.y,p.z);
        const v = light * (p===base ? .47 : p===ridge ? 1.25 : .96);
        shades.push(v*.91,v,v*.82);
      }
    }
  }
  const bladeGeometry = new T.BufferGeometry();
  bladeGeometry.setAttribute("position",new T.Float32BufferAttribute(blades,3));
  bladeGeometry.setAttribute("color",new T.Float32BufferAttribute(shades,3));
  bladeGeometry.computeVertexNormals();
  const leafMaterial = new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.83,
  });
  const matrix = new T.Matrix4(), color = new T.Color();
  for (const [bed,[x,y,z]] of bedCenters.entries()) {
    const foliage = new T.InstancedMesh(bladeGeometry,leafMaterial,70);
    foliage.name = "SouthGateLeafClusters";
    const offset = new T.Vector3(x,y,z);
    for(let i=0;i<70;i++){
      bushes.getMatrixAt(70*bed+i,matrix);
      matrix.elements[12]-=x;
      matrix.elements[13]-=y;
      matrix.elements[14]-=z;
      foliage.setMatrixAt(i,matrix);
      bushes.getColorAt(70*bed+i,color);
      foliage.setColorAt(i,color);
    }
    foliage.receiveShadow = true;
    const detail = new T.LOD();
    detail.position.copy(offset);
    detail.addLevel(foliage,0);
    detail.addLevel(new T.Group(),30,.12);
    group.add(detail);
  }
  bushes.receiveShadow = true;
  flowers.receiveShadow = true;
  group.add(bushes,flowers);
  const vertices: number[] = [];
  // Each leaf follows a curved midrib with tapered, slightly drooping pinnae.
  const ridge = (u: number, w: number) => [
    u * 3.32,
    0.98 * Math.sin(u * 3.9) + 0.21 * u - Math.abs(w) * 0.67,
    w,
  ];
  function triangle(a: number[], b: number[], c: number[]) {
    vertices.push(...a, ...b, ...c);
  }
  for (let i = 0; i < 27; i++) {
    const a = i / 27,
      b = (i + 1) / 27;
    triangle(ridge(a, -0.05), ridge(a, 0.05), ridge(b, 0.05));
    triangle(ridge(a, -0.05), ridge(b, 0.05), ridge(b, -0.05));
    for (const side of [-1, 1]) {
      const width = side * (0.08 + Math.sin(Math.PI * a) ** 0.72 * 0.43);
      triangle(ridge(a, 0), ridge(Math.min(1, b + 0.105), width), ridge(b + 0.018, 0));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  const fronds = new T.InstancedMesh(
    g,
    new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.85 }),
    palms.length * 16,
  );
  count = 0;
  for (const [x, y, z] of palms)
    for (let i = 0; i < 16; i++) {
      obj.position.set(x, y, z);
      obj.rotation.set(random() * 0.3, i * 2.4 + random() * 0.32, (i % 4) * 0.215 - 0.24, "YXZ");
      obj.scale.setScalar(0.74 + random() * 0.43);
      obj.updateMatrix();
      fronds.setMatrixAt(count, obj.matrix);
      fronds.setColorAt(
        count++,
        new T.Color().setHSL(0.214 + random() * 0.075, 0.5, 0.21 + random() * 0.14),
      );
    }
  fronds.castShadow = true;
  group.add(fronds);
  return group;
}
