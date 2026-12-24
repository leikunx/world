import { coverTrees, reserved } from "./land-cover";
import { squareFootprint } from "./dewang-square";
import { onStreet } from "./streets";
import * as T from "three";
import { drape, nearCollegeRoad } from "./terrain";
import { elevation } from "./elevation";
import { bankTrees } from "./lakeside";

// Crossed leaf clusters keep individual silhouettes readable at walking height.
export function grove(scene: T.Scene, model: T.Group) {
  let seed = 377508;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const trees: number[][] = [];
  const edge = new T.MeshStandardMaterial({ color: 0x325331, roughness: 1 });
  for (const [x, z, w, d] of [
    [-210, -1800, 3800, 1010],
    [-210, 1030, 3800, 1010],
    [-1677.5, -385, 865, 1820],
    [1257.5, -385, 865, 1820],
  ]) {
    const geo = drape(
      new T.PlaneGeometry(w, d, Math.ceil(w / 15), Math.ceil(d / 15))
        .rotateX(-Math.PI / 2)
        .translate(x, -0.17, z),
    );
    const floor = new T.Mesh(geo, edge);
    floor.receiveShadow = true;
    scene.add(floor);
  }
  model.traverse((mesh: T.Mesh) => {
    if (
      mesh.isMesh &&
      /^(Roads|XA05_East_roads|XA16_Nancuntian)/.test(mesh.name) &&
      !Array.isArray(mesh.material) &&
      mesh.material.name === "73583e"
    ) {
      // Instanced trunks and crowns are generated as pairs below.
      mesh.visible = false;
      mesh.userData.visualProxy = true;
      return;
    }
    if (
      !mesh.isMesh ||
      Array.isArray(mesh.material) ||
      !["679751", "407b63", "91b55b", "347361"].includes(mesh.material.name)
    )
      return;
    const p = mesh.geometry.attributes.position,
      seen = new Set<string>();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        h = p.getY(i) + mesh.position.y - elevation(x, z);
      if (squareFootprint(x, z) || h < 9 || onStreet(x, z, 0.6) || nearCollegeRoad(x, z)) continue;
      const key = Math.round(x) + "," + Math.round(z);
      if (seen.has(key)) continue;
      seen.add(key);
      trees.push([x, z, h]);
    }
    mesh.visible = false;
    mesh.userData.visualProxy = true;
  });
  for (let i = 0; i < 18500; i++) {
    const x = rnd() * 2900 - 1660,
      z = rnd() * 2420 - 1560;
    if (x < -1140 || (z < -825 && x < -460) || z < -1238 || z > 520 || x > 830)
      trees.push([x, z, 10 + 13 * rnd()]);
  }
  trees.push(...coreTrees().filter(([x, z]) => !onStreet(x, z, 0.6)));
  // Set trees back from the deck, clear of its landings.
  for (const [x, z] of [
    [249, -172],
    [249, -146],
    [242, -130],
    [244, -98],
    [229, -92],
    [218, -85],
    [208, -78],
    [211, -67],
    [194, -46],
    [184, -45],
    [171, -42],
    [151, -39],
    [142, -41],
    [124, -46],
    [110, -49],
    [101, -48],
    [90, -53],
    [82, -57],
    [-212, -155],
    [-174, -172],
    [-133, -178],
    [-86, -169],
    [-59, -158],
    [-39, -157],
    [-16, -164],
  ]) {
    const east = x > 200;
    const u = east ? x + 12 : x;
    if (!onStreet(u, z, 1.5)) trees.push([u, z, 6 + 4 * rnd(), -0.45]);
  }
  // Low leaf clusters behind the timber path. Leave the walk and stairs open.
  for (let i = 0; i < 100; i++) {
    const t = rnd(),
      x = 202 + t * 35,
      z = -86 - t * 24 + 4 + rnd() * 4;
    if (!onStreet(x, z, 0.8)) trees.push([x, z, 1.2 + 2 * rnd(), -0.45]);
  }
  const lake = model.getObjectByName("XA03_Lake") as T.Mesh;
  const waterRay = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  const wet = (x: number, z: number) => {
    waterRay.ray.origin.set(x, 100, z);
    return lake && waterRay.intersectObject(lake, false).length > 0;
  };
  // Dense stands frame the open lakeside walk and the footbridge.
  for (const [cx, cz, rx, rz, count] of [
    [26, -31, 12, 9, 14],
    [85, -39, 14, 7, 17],
    [151, -32, 25, 8, 30],
    [192, -32, 10, 8, 10],
    [-196, -11, 10, 6, 11],
    [-152, 29, 13, 17, 20],
    [-20, 39, 8, 17, 12],
  ]) {
    for (let i = 0; i < count * 3; i++) {
      const x = cx + (rnd() * 2 - 1) * rx,
        z = cz + (rnd() * 2 - 1) * rz;
      if (
        onStreet(x, z, 1) ||
        squareFootprint(x, z) ||
        wet(x, z) ||
        trees.some(([a, b]) => Math.hypot(x - a, z - b) < 3.8)
      )
        continue;
      trees.push([x, z, 7 + 6 * rnd()]);
    }
  }
  for (let i = trees.length - 1; i >= 0; i--)
    if (
      squareFootprint(trees[i][0], trees[i][1]) ||
      (trees[i][1] > -90 &&
        trees[i][1] < 0 &&
        trees[i][0] > -250 &&
        trees[i][0] < 245 &&
        wet(trees[i][0], trees[i][1]))
    )
      trees.splice(i, 1);
  for (const z of [37, 48, 59, 70, 99, 110, 121, 132]) {
    for (const side of [-1, 1])
      trees.push([130 - ((z + 3) * 16) / 169 + side * 9.1, z, 5.6 + rnd() * 2, 0.62]);
  }
  for (let i = trees.length - 1; i >= 0; i--) {
    const [x, z] = trees[i];
    if (x > -1240 && x < 820 && z > -1300 && z < 520 && reserved(x, z)) trees.splice(i, 1);
  }
  trees.push(...coverTrees().filter(([x, z]) => !(x > -250 && x < 335 && z < 0 && wet(x, z))));
  const stage = model.getObjectByName("MusicStage");
  if (stage) {
    const lawn = stage.userData.lawnHeight;
    for (const side of [-1, 1]) {
      for (const [x, d, h] of [
        [18, 32, 6],
        [19, 40, 7],
        [24, 34, 6],
        [31, 29, 8],
        [27, 54, 9],
        [35, 51, 8],
        [36, 58, 7],
        [21, 61, 7],
        [30, 64, 8],
        [40, 61, 6],
        [7, 57, 5],
        [7, 64, 6],
      ]) {
        const u = side * x,
          v = d + side * Math.sin(x);
        trees.push([stage.position.x + u, stage.position.z - v, h, lawn(u, v)]);
      }
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  for (let i = 0; i < 180; i++) {
    const angle = rnd() * Math.PI * 2,
      r = Math.sqrt(rnd()) * 191;
    const x = 256 + Math.cos(angle) * r,
      y = 256 + Math.sin(angle) * r;
    for (let n = 0; n < 160; n++) {
      const a = rnd() * Math.PI * 2,
        b = Math.sqrt(rnd()) * 52;
      ctx.fillStyle =
        "hsl(" +
        (86 + rnd() * 33) +
        ", " +
        (28 + rnd() * 42) +
        "%, " +
        (14 + 22 * rnd() + (480 - y) * 0.034 - Math.sin(a) * 7) +
        "%)";
      ctx.beginPath();
      ctx.ellipse(
        x + Math.cos(a) * b,
        y + Math.sin(a) * b,
        2 + rnd() * 4,
        1 + rnd() * 3,
        a,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const leaves = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, alphaTest: 0.47 }),
    trees.length * 3,
  );
  const trunks = new T.InstancedMesh(
    new T.CylinderGeometry(0.13, 0.24, 1, 6),
    new T.MeshStandardMaterial({ color: 0x625041 }),
    trees.length,
  );
  const limbs = new T.InstancedMesh(
    new T.CylinderGeometry(0.035, 0.125, 1, 5),
    trunks.material,
    trees.length * 3,
  );
  const up = new T.Vector3(0, 1, 0);
  let count = 0;
  const o = new T.Object3D();
  trees.forEach(([x, z, h, lift = 0], i) => {
    const base = elevation(x, z) + lift;
    o.position.set(x, base + h * 0.32 - 0.1, z);
    o.rotation.set(0, 0, 0);
    const girth = Math.min(1, h / 8);
    o.scale.set(girth, h * 0.66, girth);
    o.updateMatrix();
    trunks.setMatrixAt(i, o.matrix);
    const yaw = rnd() * Math.PI,
      shade = 0.48 + rnd() * 0.5;
    if (h > 4 && x > -1240 && x < 820 && z > -1290 && z < 520) {
      for (let j = 0; j < 3; j++) {
        const a = yaw + j * 2.4,
          length = h * (0.16 + 0.05 * Math.cos(x + j));
        const dir = new T.Vector3(Math.sin(a) * length, h * 0.19, Math.cos(a) * length);
        o.position.set(x, base + h * (0.27 + 0.084 * j), z).addScaledVector(dir, 0.5);
        o.scale.set(girth, dir.length(), girth);
        o.quaternion.setFromUnitVectors(up, dir.normalize());
        o.updateMatrix();
        limbs.setMatrixAt(count++, o.matrix);
      }
    }
    for (let j = 0; j < 3; j++) {
      o.position.set(x, base + h * (h < 3.3 ? 0.38 : 0.68), z);
      o.rotation.set(j === 2 ? -1.04 : 0, yaw + (j * Math.PI) / 2, 0, "YXZ");
      o.scale.set(h * 0.88, h * 0.84, 1);
      o.updateMatrix();
      leaves.setMatrixAt(3 * i + j, o.matrix);
      leaves.setColorAt(3 * i + j, new T.Color(shade, shade, shade * 0.87));
    }
  });
  leaves.castShadow = true;
  trunks.castShadow = true;
  limbs.count = count;
  trunks.name = limbs.name = "CampusBark";
  scene.add(leaves, trunks, limbs);
}

export function coreTrees() {
  let seed = 377508;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const trees: number[][] = [];
  for (let i = 0; i < 620; i++) {
    const x = -320 + rnd() * 554,
      z = 222 + rnd() * 68;
    if (Math.abs(x + 50) > 69 && Math.abs(z - 249) > 10) trees.push([x, z, 6 + rnd() * 8]);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 14; i++) trees.push([-50 + side * 39, 181 + i * 9, 9 + rnd() * 4]);
  for (const x of [464, 564])
    for (const z of [
      -394, -382, -370, -358, -346, -334, -322, -310, -262, -250, -238, -226, -214, -202, -190,
      -178,
    ])
      trees.push([x, z, 8 + Math.sin(z)]);
  trees.push(...bankTrees());
  // Plant the strips between classroom entrances and the north-south roads.
  for (let i = 0; i < 12; i++) {
    const z = 23 + i * 10;
    for (const x of [14, 110 - z * 0.094, 138 - z * 0.094, 225 - z * 0.086]) {
      if (Math.abs(z - 85) > 9) trees.push([x, z, 7 + rnd() * 3]);
    }
  }
  for (const x of [-117, -100, -38, -20])
    for (const z of [151, 154]) if (!nearCollegeRoad(x, z)) trees.push([x, z, 6 + rnd() * 2]);
  return trees.filter(([x, z]) => !nearCollegeRoad(x, z));
}
