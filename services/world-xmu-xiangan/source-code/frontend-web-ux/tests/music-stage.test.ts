import { eastBank } from "../lakeside";
import { CatmullRomCurve3 } from "three";
import { approach, bearing, findPlace, route, searchPlaces } from "../places";
import { surface } from "../ground";
import { expect, test } from "bun:test";
import { Group, Mesh, PerspectiveCamera } from "three";
import { musicStage, stageWhitebox } from "../music-stage";
import { Box3, InstancedMesh } from "three";

test("stage planting stays between paths and above the sloped lawn", () => {
  const model = new Group();
  musicStage(model);
  const root = model.getObjectByName("MusicStage")!;
  const flowers = root.getObjectByName("MusicFlowers") as InstancedMesh;
  expect(flowers.userData.visualProxy).toBe(true);
  const colors = flowers.instanceColor;
  expect(colors?.count).toBe(flowers.count);
  for (const white of [true, true, false, false, true, false]) {
    stageWhitebox(model, white);
    expect(flowers.instanceColor).toBe(white ? null : colors);
  }
  const bounds = new Box3();
  for (let i = 0; i < flowers.count; i++) {
    const transform = new Group();
    flowers.getMatrixAt(i, transform.matrix);
    const p = transform.position.setFromMatrixPosition(transform.matrix);
    bounds.expandByPoint(p);
    expect(p.y).toBeCloseTo(root.userData.lawnHeight(p.x, -p.z) + 0.16, 4);
  }
  expect(bounds.min.x - 0.24).toBeGreaterThan(1.8);
  expect(bounds.max.x + 0.24).toBeLessThan(10.75);
  expect(-bounds.max.z - 0.24).toBeGreaterThan(26.6);
  expect(-bounds.min.z + 0.24).toBeLessThan(49 - 1.2 - 10 * (10.75 / 47) ** 2);
});
test("distant music pavilion keeps three red rib fans without fetching close assets", () => {
  const model = new Group();
  const update = musicStage(model);
  const camera = new PerspectiveCamera();
  camera.position.set(151, 600, -173);
  update(camera, () => {
    throw Error("unexpected close asset load");
  });
  const mesh = model.getObjectByName("MusicDistantSlats") as Mesh;
  expect(mesh.userData.visualProxy).toBe(true);
  const g = mesh.geometry;
  g.computeBoundingBox();
  expect(g.boundingBox!.max.y).toBeCloseTo(11.7, 1);
  expect(g.boundingBox!.min.y).toBeGreaterThan(2.9);
  const p = g.attributes.position;
  expect(g.index!.count).toBe(3 * 23 * 22 * 6);
  expect(p.count).toBe(3 * 23 * 23 * 2);
  for (let i = 0; i < p.count; i++) expect(Math.hypot(p.getX(i), p.getZ(i))).toBeLessThan(18);
});
test("stage preserves distant ribs on failure and swaps in both real assets once", async () => {
  const model = new Group(),
    camera = new PerspectiveCamera();
  let now = 0,
    draws = 0,
    disposals = 0;
  const reads: string[] = [],
    errors: unknown[] = [];
  const update = musicStage(
    model,
    async (name) => {
      reads.push(name);
      if (!now) throw Error("offline");
      return Bun.file(new URL("../../../models/" + name, import.meta.url)).arrayBuffer();
    },
    () => now,
    (e) => errors.push(e),
  );
  const draw = () => {
    draws++;
  };
  const proxy = model.getObjectByName("MusicDistantSlats") as Mesh;
  proxy.geometry.addEventListener("dispose", () => disposals++);
  camera.position.copy(model.getObjectByName("MusicStage")!.position);
  camera.position.x += 261;
  await update(camera, draw);
  expect(reads).toHaveLength(0);
  camera.position.x -= 2;
  await update(camera, draw);
  expect(errors).toHaveLength(1);
  expect(proxy.parent).not.toBeNull();
  now = 4999;
  await update(camera, draw);
  expect(reads).toHaveLength(2);
  const original = proxy.material;
  const clay = new MeshStandardMaterial();
  let released = false;
  clay.addEventListener("dispose", () => {
    released = true;
  });
  now = 5000;
  const pending = update(camera, draw);
  proxy.material = clay;
  await Promise.all([pending, update(camera, draw)]);
  await update(camera, draw);
  expect(errors).toHaveLength(1);
  expect(reads.slice(2)).toEqual(["music-petal.glb", "petal-v2.glb"]);
  expect(proxy.parent).not.toBeNull();
  expect(model.getObjectByName("MusicDistantSlats")).toBeUndefined();
  expect(model.getObjectByName("MusicSlats")).toBe(proxy);
  expect(proxy.material).toBe(clay);
  expect(released).toBe(false);
  proxy.material = original;
  expect(disposals).toBe(1);
  expect(draws).toBe(1);
  const mesh = model.getObjectByName("MusicSlats") as Mesh;
  expect(mesh.geometry.attributes.position.count).toBeGreaterThan(3 * 7936);
});
import { stageTrees } from "../grove";
import { Raycaster, Vector3 } from "three";
test("stage groves rest on the sloped lawn and clear every path", () => {
  const model = new Group();
  musicStage(model);
  model.updateMatrixWorld(true);
  const root = model.getObjectByName("MusicStage")!;
  const trees = stageTrees(root, []);
  expect(trees.length).toBe(26);
  expect(stageTrees(root, trees)).toHaveLength(0);
  for (const [x, z, h, y] of trees) {
    const ray = new Raycaster(new Vector3(x, y + 20, z), new Vector3(0, -1, 0));
    const lawn = ray.intersectObject(root.getObjectByName("MusicLawn")!)[0];
    expect(Math.abs(lawn.point.y - y)).toBeLessThan(0.03);
    expect(ray.intersectObject(root.getObjectByName("MusicLawnWalks")!)).toHaveLength(0);
    expect(Math.abs(x - root.position.x)).toBeGreaterThan(17);
    expect(h).toBeGreaterThan(6);
  }
});
import { collectGroveTrees } from "../grove";
import { extendCampus } from "../extension";
import { MeshStandardMaterial } from "three";
import { gradeCampus } from "../terrain";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
test("graded campus keeps five routes clear from the lawn to the music stage", async () => {
  const { scene } = await new GLTFLoader().parseAsync(
    await Bun.file(new URL("../../../models/campus.glb", import.meta.url)).arrayBuffer(),
    "",
  );
  eastBank(scene);
  gradeCampus(scene);
  musicStage(scene);
  extendCampus(scene, () => new MeshStandardMaterial());
  scene.updateMatrixWorld(true);
  let seed = 377508;
  const trees = collectGroveTrees(
    scene,
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  const local = trees.filter(([x, z]) => Math.abs(x - 151) <= 48 && z <= -188 && z >= -272);
  const blocked = local.filter(
    ([x, z]) =>
      new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0)).intersectObject(
        scene.getObjectByName("MusicLawnWalks")!,
      ).length,
  );
  expect(local.filter((t) => t.length === 4)).toHaveLength(26);
  for (const [x, z] of local) {
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const ray = new Raycaster(new Vector3(x + dx, 100, z + dz), new Vector3(0, -1, 0));
      expect(ray.intersectObject(scene.getObjectByName("MusicLawnWalks")!)).toHaveLength(0);
    }
  }
  expect(blocked).toHaveLength(0);
  const sample = surface(scene);
  // Keep the former boardwalk endpoint reachable across both timber steps.
  for (const side of [-1, 1]) {
    let previous = 15.99;
    for (let i = 0; i <= 60; i++) {
      const height = sample.walkFloor(151 + side * (21 + i / 10), -173)!;
      expect(Math.abs(height - previous)).toBeLessThan(0.18);
      previous = height;
    }
    expect(previous).toBeCloseTo(15.65, 2);
  }
  for (const side of [-1, 1]) {
    const curve = new CatmullRomCurve3(
      [
        [25, 0],
        [30, 0],
        [37, 5],
        [44, 15],
        [46, 26],
        [46, 40],
      ].map(([u, d]) => new Vector3(151 + u * side, 0, -173 - d)),
    );
    for (const offset of [-1, 0, 1]) {
      let last = 15.65;
      for (const point of curve.getSpacedPoints(240)) {
        const h = sample.walkFloor(point.x + offset, point.z);
        if (h == null || Math.abs(last - h) > 0.1) throw Error(JSON.stringify({ point, h, last }));
        last = h;
      }
    }
  }
  expect(sample.stageWalk(151, -173)).toBe(false);
  expect(sample.stageWalk(0, -562)).toBe(false);
  for (const d of [45, 60, 69, 72, 75]) {
    const z = -173 - d;
    expect(sample.walkFloor(151, z)! - scene.userData.elevation(151, z)).toBeGreaterThan(1.6);
    expect(sample.stageWalk(151, z)).toBe(true);
  }
  const stage = findPlace(route(new URL("https://localhost/?place=music-stage")).place)!;
  expect(searchPlaces("音乐舞台", "校门与风景")).toContain(stage);
  expect(findPlace("舞台")).toBe(stage);
  expect(findPlace("俊海浩韵学生广场")).toBe(stage);
  expect(searchPlaces("俊海浩韵", "校门与风景")).toContain(stage);
  const start = approach(stage, (x, z) => {
    const y = sample.walkFloor(x, z);
    return y != null && Math.abs(y - scene.userData.elevation(x, z)) < 1.6;
  });
  expect(start).toBe(stage.landing);
  expect(bearing(start!, stage)).toBeCloseTo(stage.framing!.yaw);
  expect(start!.z).toBe(-205);
  for (const x of [139, 150, 151, 152, 163]) {
    let last: number | null = null;
    for (let i = 750; i >= 0; i--) {
      const h = sample.walkFloor(x, -173 - i / 10);
      if (h == null || !Number.isFinite(h) || (last !== null && Math.abs(h - last) > 0.2))
        throw Error(JSON.stringify({ x, d: i / 10, last, h }));
      if (i === 0) expect(h).toBeCloseTo(scene.getObjectByName("MusicStage")!.position.y + 0.99, 4);
      last = h;
    }
  }
}, 15000);

import { splitStagePalms } from "../grove";
import { palmOverview } from "../axis-palms";
import { InstancedMesh, Matrix4 } from "three";
test("lower lawn palms replace generic crowns and keep each root on the slope", () => {
  const model = new Group();
  musicStage(model);
  const sites = stageTrees(model.getObjectByName("MusicStage")!, []);
  const { trees, palms } = splitStagePalms(sites);
  expect(palms).toHaveLength(12);
  expect(trees).toHaveLength(14);
  const group = palmOverview(palms, "MusicLawnPalms", true);
  const [trunks, leaves] = group.children as InstancedMesh[];
  expect(leaves.geometry.index!.count).toBe(62 * 6);
  expect(leaves.geometry.attributes.normal.array.every(Number.isFinite)).toBe(true);
  expect((palmOverview().children[1] as InstancedMesh).geometry.index!.count).toBe(12);
  expect(leaves.count).toBe(14 * palms.length);
  const matrix = new Matrix4();
  palms.forEach(({ x, y, z, h }, i) => {
    trunks.getMatrixAt(i, matrix);
    expect(matrix.elements[13] - matrix.elements[5] / 2).toBeCloseTo(y, 4);
    leaves.getMatrixAt(i * 14, matrix);
    expect(matrix.elements[13]).toBeCloseTo(y + h, 4);
    expect(trees.some(([u, v]) => x === u && z === v)).toBe(false);
  });
});
test("stage timber is local to near coloured views and is reused", () => {
  const model = new Group();
  musicStage(model);
  const floor = model.getObjectByName("MusicFloor") as Mesh;
  const mat = floor.material as MeshStandardMaterial;
  const camera = new PerspectiveCamera();
  const draw = () => Reflect.apply(floor.onBeforeRender, floor, [null, null, camera]);
  camera.position.set(151, 250, -173);
  draw();
  expect(mat.map).toBeNull();
  camera.position.set(151, 17, -173);
  floor.material = new MeshStandardMaterial();
  draw();
  expect(mat.map).toBeNull();
  floor.material = mat;
  draw();
  const map = mat.map!;
  expect(map.repeat.x).toBe(15);
  const bytes = map.image.data;
  const red = (x: number, y: number) => bytes[4 * (512 * y + x)];
  expect(red(0, 1)).toBe(113);
  expect(red(0, 33)).toBeGreaterThan(200);
  expect(red(315, 33)).toBe(113);
  expect(red(256, 32)).toBe(113);
  draw();
  expect(mat.map).toBe(map);
});
test("boardwalk end joints sit below the apron and lawn crosswalk", () => {
  const model = new Group();
  musicStage(model);
  model.updateMatrixWorld(true);
  const group = model.getObjectByName("MusicStage")!;
  for (const side of [-1, 1]) {
    for (const [u, d, surface] of [
      [26, 0, "MusicApron"],
      [46, 39.6, "MusicLawnWalks"],
    ] as const) {
      const ray = new Raycaster(new Vector3(151 + side * u, 100, -173 - d), new Vector3(0, -1, 0));
      const height = (name: string) => ray.intersectObject(group.getObjectByName(name)!)[0].point.y;
      const delta = height(surface) - height("MusicBoardwalk");
      expect(delta).toBeGreaterThan(0.01);
      expect(delta).toBeLessThan(0.05);
    }
  }
});
test("lawn lamp posts are rooted off the curved paths and clear the trees", () => {
  const model = new Group();
  musicStage(model);
  model.updateMatrixWorld(true);
  const stage = model.getObjectByName("MusicStage")!;
  const trees = stageTrees(stage, []);
  for (const side of [-1, 1])
    for (const [u, d] of [
      [17, 45],
      [33, 41],
      [16, 71],
      [32, 69],
    ]) {
      const x = 151 + side * u,
        z = -173 - d;
      const ray = new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0));
      const hits = (name: string) => ray.intersectObject(stage.getObjectByName(name)!);
      expect(hits("MusicLawnWalks")).toHaveLength(0);
      expect(hits("MusicPathPoles")[0].point.y - hits("MusicLawn")[0].point.y).toBeCloseTo(4.4, 1);
      expect(Math.min(...trees.map(([a, b]) => Math.hypot(a - x, b - z)))).toBeGreaterThan(3);
    }
});
import { lightStage } from "../music-stage";
test("dusk turns on both sets of stage lenses and leaves poles dark", () => {
  const model = new Group();
  musicStage(model);
  for (const evening of [false, true, false]) {
    lightStage(model, evening);
    for (const name of ["MusicLampCaps", "MusicPathLenses", "MusicPathPoles"]) {
      const m = (model.getObjectByName(name) as Mesh).material as MeshStandardMaterial;
      expect(m.emissive.r * m.emissiveIntensity > 0).toBe(evening && name !== "MusicPathPoles");
    }
  }
});
test("eight lights warm the curved pavement at dusk without changing the walk mesh", () => {
  const model = new Group();
  musicStage(model);
  const path = model.getObjectByName("MusicLawnWalks") as Mesh;
  const mat = path.material as MeshStandardMaterial;
  const g = path.geometry;
  const p = g.attributes.position;
  const original = p.array.slice();
  expect(g.hasAttribute("color")).toBe(false);
  lightStage(model, true);
  const color = g.attributes.color;
  expect(mat.vertexColors).toBe(true);
  expect(path.userData.sources).toHaveLength(8);
  for (const source of path.userData.sources as Vector3[]) {
    let max = 0;
    for (let i = 0; i < p.count; i++) {
      if (Math.hypot(p.getX(i) - source.x, p.getZ(i) - source.z) < 3)
        max = Math.max(max, color.getX(i));
      if (Math.abs(p.getX(i)) < 1) expect(color.getX(i)).toBe(1);
    }
    expect(max).toBeGreaterThan(1.5);
  }
  lightStage(model, false);
  expect(mat.vertexColors).toBe(false);
  lightStage(model, true);
  expect(g.attributes.color).toBe(color);
  expect(p.array).toEqual(original);
});
test("dusk while in whitebox leaves shared clay unmodified", () => {
  const model = new Group();
  musicStage(model);
  const clay = new MeshStandardMaterial();
  const path = model.getObjectByName("MusicLawnWalks") as Mesh;
  const lens = model.getObjectByName("MusicPathLenses") as Mesh;
  const paving = path.material as MeshStandardMaterial,
    glass = lens.material as MeshStandardMaterial;
  path.material = lens.material = clay;
  lightStage(model, true);
  expect(clay.vertexColors).toBe(false);
  expect(clay.emissive.getHex()).toBe(0);
  expect(paving.vertexColors).toBe(true);
  expect(glass.emissiveIntensity).toBeGreaterThan(1);
});

