import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { elevation } from "./elevation";

const stageMaterials = new WeakMap<T.Object3D, T.MeshStandardMaterial>();
const flowerColors = new WeakMap<T.InstancedMesh, T.InstancedBufferAttribute>();

// Three.js multiplies even an untextured clay material by instanceColor.
export function stageWhitebox(model: T.Object3D, white: boolean) {
  const flowers = model.getObjectByName("MusicFlowers");
  if (!(flowers instanceof T.InstancedMesh)) return;
  if (white && flowers.instanceColor) {
    flowerColors.set(flowers, flowers.instanceColor);
    flowers.instanceColor = null;
  } else if (!white && flowerColors.has(flowers)) {
    flowers.instanceColor = flowerColors.get(flowers)!;
    flowerColors.delete(flowers);
  }
}
const MUSIC_PETAL = ["music-petal.glb", "petal-v2.glb"] as const;

// XA03, lakeside stage. Three arches share feet at the vertices of an equilateral triangle.
export function musicStage(
  model: T.Group,
  read = async (name: (typeof MUSIC_PETAL)[number]) =>
    (await import("./resources")).modelBytes(name),
  now = () => performance.now(),
  report = (error: unknown) => console.error(error),
) {
  const old = model.getObjectByName("Square");
  old?.removeFromParent();
  const root = new T.Group();
  root.name = "MusicStage";
  root.position.set(151, elevation(151, -173), -173);
  model.add(root);
  function add(g: T.BufferGeometry, color: number, name: string, overhead = false) {
    const mesh = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ color, side: T.DoubleSide, roughness: 0.68 }),
    );
    mesh.name = name;
    stageMaterials.set(mesh, mesh.material);
    mesh.userData.visualProxy = overhead;
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  }
  // Inverse projection of the timber rim in z19 435201–2/251268.
  // Preserve the stair connection on the inland axis and widen the pier line.
  const apronX = 27.5;
  add(new T.CylinderGeometry(23, 23, 0.22, 96).scale(apronX / 23, 1, 1).translate(0, 0.54, 0), 0xc6b9a6, "MusicApron");
  const floor = add(
    new T.CylinderGeometry(18, 18.1, 0.34, 96).scale(23.5 / 18, 1, 19 / 18).translate(0, 0.82, 0),
    0xaf7051,
    "MusicFloor",
  );
  const wood = floor.material;
  floor.onBeforeRender = (_renderer, _scene, camera) => {
    if (wood.map || floor.material !== wood || camera.position.distanceTo(root.position) > 130)
      return;
    wood.map = stageTimber();
    wood.needsUpdate = true;
  };
  add(new T.CylinderGeometry(19.5, 19.5, 0.17, 96).scale(24 / 19.5, 1, 1).translate(0, 0.735, 0), 0xa4805a, "MusicStep");
  const paths: T.BufferGeometry[] = [];
  // Local d runs inland from the centre of the circular stage.
  // Heights are estimated from the student plaza photographs.
  function lawnHeight(x: number, d: number) {
    const edge =
      T.MathUtils.smoothstep(48 - Math.abs(x), 0, 23) * T.MathUtils.smoothstep(d, 15, 21);
    const rise =
      1.22 * T.MathUtils.smoothstep(Math.hypot(Math.min(15, Math.abs(x)), d), 23, 27) +
      3.5 * T.MathUtils.smoothstep(d, 28, 68) +
      1.2 * T.MathUtils.smoothstep(d, 68, 72);
    return edge * rise * (1 - T.MathUtils.smoothstep(d, 77, 99));
  }
  root.userData.lawnHeight = lawnHeight;
  function strip(x: number, d: number, width: number, depth: number, lift: number, bend = 0) {
    const g = new T.PlaneGeometry(width, depth, Math.ceil(width), Math.ceil(depth))
      .rotateX(-Math.PI / 2)
      .translate(x, 0, -d);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setZ(i, p.getZ(i) + bend * (p.getX(i) / 47) ** 2);
      p.setY(i, lawnHeight(p.getX(i), -p.getZ(i)) + lift);
    }
    g.computeVertexNormals();
    return g;
  }
  add(strip(0, 57, 96, 84, 0.015), 0x759747, "MusicLawn").material.name = "bfd593";
  const walks = [strip(0, 49, 94, 2.4, 0.075, 10), strip(0, 75, 94, 5, 0.075, 6)];
  for (const x of [-12, 12]) walks.push(strip(x, 49.5, 2.5, 51, 0.075));
  walks.push(strip(0, 47.5, 3.6, 41, 0.09));
  const paving = add(mergeGeometries(walks), 0xd7c8ac, "MusicLawnWalks");
  // z19 435202-251268 shows a flower bed between the steps and the crosswalk.
  // The exact planting pattern and dimensions are estimates.
  const bed = add(strip(6.25, 37, 8, 19, 0.055), 0x536330, "MusicBed", true);
  bed.castShadow = false;
  const flowers = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ roughness: 0.93 }),
    24 * 56,
  );
  flowers.name = "MusicFlowers";
  flowers.userData.visualProxy = true;
  flowers.receiveShadow = true;
  const plant = new T.Object3D();
  const palette = [0x47672a, 0x829333, 0x638332, 0xc34c64, 0xeeb24d, 0xef999c];
  let seed = 435202;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  for (let i = 0; i < flowers.count; ++i) {
    const x = 2.25 + (i % 24 + 0.25 + random() * 0.5) / 3;
    const d = 27.5 + (Math.floor(i / 24) + 0.25 + random() * 0.5) * 19 / 56;
    plant.position.set(x, lawnHeight(x, d) + 0.16, -d);
    plant.scale.set(0.24, 0.12 + random() * 0.18, 0.24);
    plant.rotation.y = random() * Math.PI;
    plant.updateMatrix();
    flowers.setMatrixAt(i, plant.matrix);
    flowers.setColorAt(i, new T.Color(palette[Math.floor(random() * palette.length)]));
  }
  root.add(flowers);
  for (let i = 0; i < 8; i++) {
    const h = 4.8 + (i + 1) * 0.15;
    paths.push(new T.BoxGeometry(5, h, 0.5).translate(0, h / 2, -68.25 - i * 0.5));
  }
  paths.push(new T.BoxGeometry(5, 6, 0.6).translate(0, 3, -72.3));
  for (let i = 0; i < 5; i++) {
    const g = new T.RingGeometry(22.6 + i * 0.8, 23.41 + i * 0.8, 56, 1, 0.28, Math.PI - 0.56);
    g.rotateX(-Math.PI / 2).translate(0, 0.71 + i * 0.15, 0);
    paths.push(g);
    const riser = new T.CylinderGeometry(
      22.6 + i * 0.8,
      22.6 + i * 0.8,
      0.71 + i * 0.15,
      56,
      1,
      true,
      Math.PI / 2 + 0.28,
      Math.PI - 0.56,
    );
    paths.push(riser.translate(0, (0.71 + i * 0.15) / 2, 0));
  }
  paths.push(
    new T.CylinderGeometry(
      26.6,
      26.6,
      1.3,
      56,
      1,
      true,
      Math.PI / 2 + 0.28,
      Math.PI - 0.56,
    ).translate(0, 0.65, 0),
  );
  add(mergeGeometries(paths), 0xddd4be, "MusicPaths");
  const piers: T.BufferGeometry[] = [];
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20;
    piers.push(
      new T.CylinderGeometry(0.14, 0.16, 0.65, 8).translate(
        (apronX - 0.3) * Math.cos(a),
        0.36,
        22.7 * Math.sin(a),
      ),
    );
  }
  add(mergeGeometries(piers), 0x62584c, "MusicPiers");
  // XQFG-2 shows a curved waterside walk on either side of the apron.
  // Estimated 3.6 m deck, joining the ends of the lower lawn crosswalk.
  const decks: T.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const curve = new T.CatmullRomCurve3(
      [
        [25, 0],
        [30, 0],
        [37, 5],
        [44, 15],
        [46, 26],
        [46, 40],
      ].map(([u, d]) => new T.Vector3(side * u, 0, -d)),
    );
    const deck = new T.BoxGeometry(3.6, 0.22, 1, 4, 1, 64);
    const p = deck.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = 0.5 - p.getZ(i);
      const center = curve.getPointAt(t),
        dir = curve.getTangentAt(t);
      const x = center.x - dir.z * p.getX(i),
        z = center.z + dir.x * p.getX(i);
      // Tuck the ends below the apron and crosswalk to avoid coplanar faces.
      const apronJoint = 0.024 * (1 - T.MathUtils.smoothstep(t, 0.045, 0.12));
      const pathJoint = 0.024 * T.MathUtils.smoothstep(t, 0.92, 0.97);
      const y =
        0.65 -
        0.575 * T.MathUtils.smoothstep(t, 0.5, 1) +
        lawnHeight(x, -z) -
        apronJoint -
        pathJoint;
      p.setXYZ(i, x, y + p.getY(i) - 0.11, z);
    }
    deck.computeVertexNormals();
    decks.push(deck);
  }
  add(mergeGeometries(decks), 0xbda286, "MusicBoardwalk");
  const lights: T.BufferGeometry[] = [];
  const caps: T.BufferGeometry[] = [];
  // Keep the landward steps and both access paths clear.
  for (let i = 1; i < 30; i++) {
    const a = (Math.PI * i) / 30;
    const x = 22.5 * Math.cos(a),
      z = 22.5 * Math.sin(a);
    lights.push(new T.CylinderGeometry(0.09, 0.11, 0.44, 8).translate(x, 0.87, z));
    caps.push(new T.CylinderGeometry(0.09, 0.09, 0.08, 8).translate(x, 1.13, z));
  }
  add(mergeGeometries(lights), 0x34383b, "MusicBollards");
  add(mergeGeometries(caps), 0xffebc5, "MusicLampCaps");
  // XQFG-2: pale single-arm fixtures beside the curved lawn paths.
  // Height and spacing are estimated relative to the adjacent palms.
  const sources: T.Vector3[] = [];
  const poles: T.BufferGeometry[] = [],
    lenses: T.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (const [u, d] of [
      [17, 45],
      [33, 41],
      [16, 71],
      [32, 69],
    ]) {
      const x = side * u,
        z = -d,
        base = lawnHeight(x, d) + 0.015;
      sources.push(new T.Vector3(x, base + 4.265, z - 1.05));
      poles.push(
        new T.CylinderGeometry(0.065, 0.11, 4.4, 10).translate(x, base + 2.2, z),
        new T.CylinderGeometry(0.16, 0.18, 0.32, 10).translate(x, base + 0.14, z),
        new T.BoxGeometry(0.1, 0.09, 0.92).translate(x, base + 4.35, z - 0.41),
        new T.BoxGeometry(0.3, 0.11, 0.68).translate(x, base + 4.34, z - 1.05),
        new T.BoxGeometry(0.21, 0.37, 0.18).translate(x, base + 3.25, z + 0.15),
      );
      lenses.push(new T.BoxGeometry(0.26, 0.045, 0.58).translate(x, base + 4.265, z - 1.05));
    }
  }
  paving.userData.sources = sources;
  add(mergeGeometries(poles), 0xc2c8c9, "MusicPathPoles");
  add(mergeGeometries(lenses), 0xfff3d9, "MusicPathLenses");
  const feet: T.BufferGeometry[] = [];
  const beams: T.BufferGeometry[] = [];
  const panels: T.BufferGeometry[] = [];
  function point(i: number, t: number) {
    const a = (i * Math.PI) / 28;
    return new T.Vector3(
      8 * Math.sqrt(3) * Math.cos(a),
      1 + Math.sin(a) * (10.7 - 4.6 * t * t),
      -8 - 7 * t * Math.sin(a),
    );
  }
  for (let k = 0; k < 3; k++) {
    const angle = (k * 2 * Math.PI) / 3;
    feet.push(
      new T.CylinderGeometry(0.46, 0.68, 0.72, 12)
        .translate(8 * Math.sqrt(3), 1.34, -8)
        .rotateY(angle),
    );
    for (const t of [0, 0.5, 1]) {
      const path = new T.CatmullRomCurve3(Array.from({ length: 29 }, (_, i) => point(i, t)));
      beams.push(new T.TubeGeometry(path, 40, 0.14, 6, false).rotateY(angle));
    }
    for (const i of [0, 25]) {
      for (let j = 1; j < 24; j++) {
        const path = new T.CatmullRomCurve3(
          Array.from({ length: 4 }, (_, n) => point(i + n, j / 24)),
        );
        beams.push(new T.TubeGeometry(path, 3, 0.063, 5, false).rotateY(angle));
      }
    }
    const vertices: number[] = [];
    for (let i = 0; i < 28; i++) {
      vertices.push(...point(i, 0).toArray(), 0, 12.15, 0, ...point(i + 1, 0).toArray());
    }
    const film = new T.BufferGeometry();
    film.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    film.computeVertexNormals();
    panels.push(film.rotateY(angle));
  }
  add(mergeGeometries(feet), 0x873b34, "MusicFeet");
  add(mergeGeometries(beams), 0x973b37, "MusicArches", true);
  add(mergeGeometries(panels), 0xfff9eb, "MusicMembrane", true);
  // Keep the red ribs visible beyond the detailed GLB loading radius.
  // Use the same arch parameterization as the two end sections above.
  const ribs: number[] = [],
    faces: number[] = [];
  const axis = new T.Vector3(0, 1, 0);
  for (let k = 0; k < 3; k++) {
    const angle = (k * 2 * Math.PI) / 3;
    for (let j = 1; j < 24; j++) {
      for (let i = 3; i <= 25; i++) {
        const a = ribs.length / 3;
        for (const offset of [-0.32, 0.32]) {
          const v = point(i, (j + offset) / 24).applyAxisAngle(axis, angle);
          ribs.push(v.x, v.y, v.z);
        }
        if (i < 25) faces.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
  }
  const distant = new T.BufferGeometry();
  distant.setIndex(faces);
  distant.setAttribute("position", new T.Float32BufferAttribute(ribs, 3));
  distant.computeVertexNormals();
  const proxy = add(distant, 0xae4141, "MusicDistantSlats", true);
  let loading = false,
    ready = false,
    retryAt = 0;
  return (camera: T.Camera, draw: () => void) => {
    if (ready || loading || now() < retryAt || camera.position.distanceTo(root.position) > 260)
      return;
    loading = true;
    return Promise.all(
      MUSIC_PETAL.map(async (urls) => new GLTFLoader().parseAsync(await read(urls), "")),
    )
      .then(([slats, braces]) => {
        const parts = [
          slats.scene.getObjectByName("xa_slats"),
          braces.scene.getObjectByName("xa_crossbars"),
        ].flatMap((mesh) =>
          [0, 1, 2].map((k) => (mesh as T.Mesh).geometry.clone().rotateY((k * 2 * Math.PI) / 3)),
        );
        const detail = mergeGeometries(parts);
        if (!detail) throw Error("Incompatible stage meshes");
        // Keep the mesh registered in the campus palette. The active material
        // may be shared clay when the asynchronous GLBs finish loading.
        const previous = proxy.geometry;
        proxy.geometry = detail;
        proxy.name = "MusicSlats";
        ready = true;
        previous.dispose();
        root.updateMatrixWorld(true);
        draw();
      })
      .catch((error) => {
        retryAt = now() + 5000;
        report(error);
      })
      .finally(() => {
        loading = false;
      });
  };
}

// XQFG-2 shows a warm timber surface inside the pale outer apron.
// D estimates: 15 cm courses, 2.4 m staggered boards, 5 mm gaps.
export function stageTimber() {
  const size = 512;
  const bytes = new Uint8Array(size * size * 4);
  let seed = 377508;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pattern = new Float32Array(32 * size);
  for (let x = 0; x < size; x++) {
    const wave = Math.sin(x * 0.043) * 0.85 + Math.sin(x * 0.015) * 1.6;
    for (let j = 0; j < 32; j++) {
      pattern[j * size + x] = Math.sin((j + wave) * 2.6) * 4 + Math.sin((j + wave) * 0.8) * 3;
    }
  }
  for (let row = 0; row < 16; row++) {
    const tone = 222 + noise() * 21;
    const shift = (row * 197) % size;
    for (let j = 0; j < 32; j++) {
      const fibre = noise() * 8;
      for (let i = 0; i < size; i++) {
        const x = (i + shift) % size;
        const index = ((row * 32 + j) * size + i) * 4;
        const grain = pattern[j * size + x];
        const value = x === 0 || j === 0 ? 113 : Math.min(255, tone + fibre + grain + noise() * 7);
        bytes[index] = value;
        bytes[index + 1] = value * 0.98;
        bytes[index + 2] = value * 0.96;
        bytes[index + 3] = 255;
      }
    }
  }
  const map = new T.DataTexture(bytes, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(15, 15);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

export function lightStage(model: T.Object3D, evening: boolean) {
  const path = model.getObjectByName("MusicLawnWalks") as
    | T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
    | undefined;
  const pavingMaterial = path && stageMaterials.get(path);
  if (path && pavingMaterial) {
    const g = path.geometry;
    // Bake the downward-facing fixtures into the actual sloped pavement.
    // No additional draw calls, shadow passes, or collision geometry.
    if (evening && !g.hasAttribute("color")) {
      const p = g.attributes.position;
      const colors = new Float32Array(p.count * 3);
      const v = new T.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        let intensity = 0;
        for (const source of path.userData.sources as T.Vector3[]) {
          const dy = source.y - v.y;
          if (dy <= 0) continue;
          const r2 = v.distanceToSquared(source);
          const cosine = dy / Math.sqrt(r2);
          const cone = T.MathUtils.smoothstep(cosine, 0.46, 0.93);
          intensity += (32 * cone * cosine) / r2;
        }
        colors.set([1 + intensity, 1 + 0.72 * intensity, 1 + 0.38 * intensity], 3 * i);
      }
      g.setAttribute("color", new T.BufferAttribute(colors, 3));
    }
    if (pavingMaterial.vertexColors !== evening) {
      pavingMaterial.vertexColors = evening;
      pavingMaterial.needsUpdate = true;
    }
  }
  for (const name of ["MusicLampCaps", "MusicPathLenses"]) {
    const mesh = model.getObjectByName(name) as
      | T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
      | undefined;
    const lampMaterial = mesh && stageMaterials.get(mesh);
    if (!lampMaterial) continue;
    lampMaterial.emissive.setHex(0xffdfaa);
    lampMaterial.emissiveIntensity = evening ? 2.4 : 0;
  }
}

