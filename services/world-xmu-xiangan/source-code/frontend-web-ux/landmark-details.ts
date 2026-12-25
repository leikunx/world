import {fitPoolFacade} from "./natatorium";
import { observatoryEntrance } from "./observatory-entrance";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { modelBytes } from "./resources";
import {diningHall as dining} from "./siyuan-layout";
import { elevation } from "./elevation";

import { landmarkFiles } from "./landmark-files";
import {fitAiqiuFacade} from "./aiqiu";
import { diningPortal, fitDiningScreen } from "./siyuan-screen";
const placements = [
  ["Dewang", -67 - Math.sin(.075) * 50, 89, 1, 1, .075, -67, 89],
  ["Kunluan",69,82,1,1,-.105,69,82],
  ["lin",358,-311,1,1,0,358,-311],
  ["jingfeng",500,-480,1,1,0,471,-446],
  ["observatory", -466, -104, 1, 1, 0, -466, -104],
  ["pool", 0, -562, 1, 1, 0, 0, -562],
  ["aiqiu", -142, -570, 1.36, 1.3, 0, -142, -570],
  ["siyuan", dining.x, dining.z, 1, 1, dining.yaw, dining.baseX, dining.baseZ],
  ["stadium", 662, -290, 1, 1, 0, 662, -290],
] as const;

// Exported details share the parent building's local axes, base and scale.
export function landmarkDetails(scene: T.Group, read: typeof modelBytes = async name =>
  (await import("./resources")).modelBytes(name)) {
  const records = placements.map(([id, x, z, sx, sz, angle, bx, bz]) => ({
    id,
    position: new T.Vector3(x, elevation(bx, bz), z),
    sx,
    sz,
    angle,
    mesh: undefined as T.Group | undefined,
    retry: 0,
    started: false,
    pending: undefined as Promise<void> | undefined,
  }));
  let inFlight = 0;
  function update(camera: T.Camera, draw: () => void, grid = false) {
    const visible = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const r of records) {
      if (grid && r.mesh) continue;
      const distance = r.position.distanceTo(camera.position);
      const range = r.id === "Kunluan" ? 125 : 165;
      if (r.mesh) {
        const visible = distance < range + 15;
        if (r.mesh.visible !== visible) {
          r.mesh.visible = visible;
          draw();
        }
        continue;
      }
      if (inFlight >= 2) continue;
      if (
        r.started ||
        performance.now() < r.retry ||
        (!grid && distance > range) ||
        !visible.intersectsSphere(new T.Sphere(r.position, 100))
      )
        continue;
      r.started = true;
      inFlight++;
      r.pending = Promise.all(
        landmarkFiles[r.id].map(async (urls) =>
          new GLTFLoader().parseAsync(await read(urls), ""),
        ),
      )
        .then(([{ scene: part }, second]) => {
          if (r.id === "Dewang") {
            const detail = dewangDetails(part);
            detail.position.copy(r.position);
            detail.rotation.y = r.angle;
            detail.visible = !grid;
            r.mesh = detail;
            scene.add(detail);
            return;
          }
          if(r.id==="Kunluan"){

            part.name="KunluanDetails";
            part.position.copy(r.position);part.rotation.y=r.angle;
            part.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
            r.mesh = part;
          part.visible = !grid;
            scene.add(part);
            return;
          }
          if (r.id === "lin" || r.id === "observatory" || r.id === "jingfeng" || r.id === "aiqiu" || r.id === "pool") {
            if(r.id==="aiqiu")fitAiqiuFacade(part);
            if(r.id==="pool")fitPoolFacade(part);
            if (r.id === "observatory") part.add(observatoryEntrance());
            part.name = r.id + "Details";
            part.position.copy(r.position);
            part.scale.set(r.sx,1,r.sz);
            r.mesh = part;
            part.visible = !grid;
            scene.add(part);
            return;
          }
          const detail = second.scene;
          const mesh = detail.children[0] as T.Mesh;
          const transforms: T.Matrix4[] = [];
          if (r.id === "stadium")
            for (let z = -32; z <= 32; z += 8)
              transforms.push(new T.Matrix4().makeTranslation(0, 0, z));
          if (r.id === "siyuan") {
            fitDiningScreen(part);
            part.add(diningPortal());
            transforms.push(new T.Matrix4());
          }
          const instances = new T.InstancedMesh(mesh.geometry, mesh.material, transforms.length);
          instances.name = mesh.name;
          transforms.forEach((matrix, i) => instances.setMatrixAt(i, matrix));
          part.add(instances);
          part.name = "Sculta_" + r.id;
          part.position.copy(r.position);
          part.scale.set(r.sx, 1, r.sz);
          part.rotation.y = r.angle;
          part.traverse((o) => {
            if (o instanceof T.Mesh) o.receiveShadow = true;
          });
          r.mesh = part;
          part.visible = !grid;
            scene.add(part);
        })
        .catch((error) => {
          r.retry = performance.now() + 30000;
          r.started = false;
          console.error(error);
        })
        .finally(() => {
          inFlight--;
          r.pending = undefined;
          draw();
        });
    }
  }
  async function prepareGrid(camera: T.Camera, shells: (T.Object3D | undefined)[]) {
    const frustum = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const needed = records.filter(r => frustum.intersectsSphere(new T.Sphere(r.position, 100)));
    while (needed.some(r => !r.mesh)) {
      update(camera, () => {}, true);
      const jobs = records.flatMap(r => r.pending ? [r.pending] : []);
      if (!jobs.length) throw Error("Missing grid details: " + needed.filter(r => !r.mesh).map(r => r.id));
      await Promise.all(jobs);
    }
    // Apply only during the synchronous draw, after all asynchronous loads.
    return () => {
      const saved = new Map<T.Object3D, boolean>();
      const set = (o: T.Object3D, value: boolean) => {
        saved.set(o, o.visible);
        o.visible = value;
      };
      for (const r of records) if (r.mesh) set(r.mesh, needed.includes(r));
      if (needed.some(r => r.id === "Kunluan"))
        for (const shell of shells) if (shell) set(shell, false);
      return () => { for (const [o, visible] of saved) o.visible = visible; };
    };
  }
  return Object.assign(update, { prepareGrid });
}

// Sculta exports the full shell with the detail pass. Keep only the four
// repeated fittings so the playable entrance and stairs remain unobstructed.
export function dewangDetails(source: T.Group) {
  if (source.children.length === 4 && source.children.every(o => o instanceof T.InstancedMesh)) {
    source.name = "DewangDetails";
    for (const mesh of source.children) mesh.receiveShadow = true;
    return source;
  }
  const group = new T.Group();
  group.name = "DewangDetails";
  source.updateMatrixWorld(true);
  const batches = new Map<T.BufferGeometry, T.Mesh[]>();
  source.traverse(o => {
    if (!(o instanceof T.Mesh) || !o.name.startsWith("detail_")) return;
    const rows = batches.get(o.geometry) ?? [];
    rows.push(o);
    batches.set(o.geometry, rows);
  });
  for (const [geometry, rows] of batches) {
    const mesh = new T.InstancedMesh(geometry, rows[0].material, rows.length);
    rows.forEach((row, i) => mesh.setMatrixAt(i, row.matrixWorld));
    mesh.name = rows[0].name.replace(/_\d+$/, "");
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
