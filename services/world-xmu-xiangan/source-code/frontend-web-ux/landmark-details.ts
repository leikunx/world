import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelBytes } from "./model-bytes";
import { detailedModels } from "./landmark-models";
import { elevation } from "./elevation";

const placements = [
  ["Kunluan", 69, 82, 1, 1, -0.105, 69, 82],
  ["lin", 358, -311, 1, 1, 0, 358, -311],
  ["jingfeng", 500, -480, 1, 1, 0, 471, -446],
  ["observatory", -466, -104, 1, 1, 0, -466, -104],
  ["pool", 0, -562, 1, 1, 0, 0, -562],
  ["aiqiu", -142, -570, 1.36, 1.3, 0, -142, -570],
  ["siyuan", -306, -614, 1, 1, 0.38, -321, -610],
  ["stadium", 662, -290, 1, 1, 0, 662, -290],
] as const;

// Exported details share the parent building's local axes, base and scale.
export function landmarkDetails(scene: T.Scene) {
  const records = placements.map(([id, x, z, sx, sz, angle, bx, bz]) => ({
    id,
    position: new T.Vector3(x, elevation(bx, bz), z),
    sx,
    sz,
    angle,
    range: id === "observatory" ? 150 : id === "stadium" ? 280 : 215,
    detail: undefined as T.Group | undefined,
    shell: undefined as T.Object3D | undefined,
    retry: 0,
    started: false,
  }));
  let inFlight = 0;
  const bounds = new T.Sphere();
  const visible = new T.Frustum(),
    projection = new T.Matrix4();
  return (
    camera: T.Camera,
    draw: () => void,
    enabled = true,
    focus?: { x: number; z: number },
    scale = 1,
  ) => {
    visible.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const r of records) {
      // Returning to the overview must restore its original geometry even if
      // a previous close view finished loading after the camera moved away.
      // Portrait mode backs the camera away to fit the selected plot. Do
      // not expand the download radius for unrelated nearby buildings.
      const framed = focus && Math.hypot(focus.x - r.position.x, focus.z - r.position.z) < 40;
      const near =
        enabled && camera.position.distanceTo(r.position) <= r.range * (framed ? scale : 1);
      if (r.detail) {
        r.detail.visible = near;
        if (r.shell) {
          r.shell.visible = !near;
          for (const name of ["Kunluan_Bays", "Kunluan_Fins"]) {
            const windows = scene.getObjectByName(name);
            if (windows) windows.visible = !near;
          }
        }
        continue;
      }
      if (inFlight >= 2 || !near) continue;
      if (
        r.started ||
        performance.now() < r.retry ||
        !visible.intersectsSphere(bounds.set(r.position, 100))
      )
        continue;
      r.started = true;
      inFlight++;
      Promise.all(
        detailedModels[r.id].map(async (name) =>
          new GLTFLoader().parseAsync(await modelBytes(name), ""),
        ),
      )
        .then(([{ scene: part }, second]) => {
          part.visible = false;
          if (r.id === "Kunluan") {
            const shell = scene.getObjectByName("Kunluan");
            if (!shell) throw Error("Missing Kunluan shell");
            r.shell = shell;
            part.name = "KunluanDetails";
            part.position.copy(r.position);
            part.rotation.y = r.angle;
            part.traverse((o) => {
              if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
            });
            scene.add(part);
            r.detail = part;
            return;
          }
          if (
            r.id === "lin" ||
            r.id === "observatory" ||
            r.id === "jingfeng" ||
            r.id === "aiqiu" ||
            r.id === "pool"
          ) {
            part.name = r.id + "Details";
            part.position.copy(r.position);
            part.scale.set(r.sx, 1, r.sz);
            scene.add(part);
            r.detail = part;
            return;
          }
          const detail = second.scene;
          const mesh = detail.children[0] as T.Mesh;
          const transforms: T.Matrix4[] = [];
          if (r.id === "stadium")
            for (let z = -32; z <= 32; z += 8)
              transforms.push(new T.Matrix4().makeTranslation(0, 0, z));
          if (r.id === "siyuan") transforms.push(new T.Matrix4());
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
          scene.add(part);
          r.detail = part;
        })
        .catch((error) => {
          r.retry = performance.now() + 30000;
          r.started = false;
          console.error(error);
        })
        .finally(() => {
          inFlight--;
          draw();
        });
    }
  };
}
