import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { download } from "./model-parts";
import { elevation } from "./elevation";

declare const LANDMARK_PARTS: Record<string, string[][]>;
const placements = [
  ["Kunluan",69,82,1,1,-.105,69,82],
  ["lin",358,-311,1,1,0,358,-311],
  ["jingfeng",500,-480,1,1,0,471,-446],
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
    retry: 0,
    started: false,
  }));
  let inFlight = 0;
  return (camera: T.Camera, draw: () => void) => {
    const visible = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const r of records) {
      if (inFlight >= 2) break;
      if (
        r.started ||
        performance.now() < r.retry ||
        r.position.distanceTo(camera.position) > (r.id === "lin" ? 315 : r.id === "observatory" ? 190 : r.id === "jingfeng" ? 270 : 420) ||
        !visible.intersectsSphere(new T.Sphere(r.position, 100))
      )
        continue;
      r.started = true;
      inFlight++;
      Promise.all(
        LANDMARK_PARTS[r.id].map(async (urls) =>
          new GLTFLoader().parseAsync(await download(urls), ""),
        ),
      )
        .then(([{ scene: part }, second]) => {
          if(r.id==="Kunluan"){
            const shell=scene.getObjectByName("Kunluan");
            if(!shell)throw Error("Missing Kunluan shell");
            shell.visible=false;
            part.name="KunluanDetails";
            part.position.copy(r.position);part.rotation.y=r.angle;
            part.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
            scene.add(part);
            return;
          }
          if (r.id === "lin" || r.id === "observatory" || r.id === "jingfeng" || r.id === "aiqiu" || r.id === "pool") {
            part.name = r.id + "Details";
            part.position.copy(r.position);
            part.scale.set(r.sx,1,r.sz);
            scene.add(part);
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
