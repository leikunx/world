// Independent visual cross-check. Render the regular walk scene at the
// registered eye points. No HUD, riders or post-processing. These full
// materials and shadows must never be scored as the basic colour pass.
import * as T from "three";
import { campus } from "../../frontend-web-ux/src/campus";
import { lighting } from "../../frontend-web-ux/src/light";
import { canStand, surface } from "../../frontend-web-ux/src/navigation";
import { courtFloor, gym } from "../../frontend-web-ux/src/gym-plan";

export async function textured(places, view, arrayOf) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  document.body.appendChild(renderer.domElement);
  const status = document.getElementById("progress");
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera();
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const lights = lighting(scene, false);
  const field = campus(scene, renderer, camera, false, () => {});
  await document.fonts.ready;
  await field.base();
  await field.all();
  lights.set(false);
  field.dusk(false);
  let n = 0;
  const queue = [];
  const rejected = [];
  for (const p of places)
    for (const spec of p.机位) {
      const id = p.编号 + "-" + spec.id;
      status.textContent = id + " · " + p.名称 + " · 日间漫游材质";
      const [x, y, z] = spec.位置,
        raise = spec.楼层偏移 ?? 0;
      camera.copy(view(spec));
      const [w, h] = spec.分辨率;
      if (renderer.domElement.width !== w || renderer.domElement.height !== h)
        renderer.setSize(w, h, false);
      const yaw = Math.atan2(spec.目标[0] - x, z - spec.目标[2]);
      await field.required(x, z, false, 0, yaw);
      const stand = canStand(x, z, raise);
      const ground = surface(x, z);
      const diff = Math.abs(ground + raise + spec.眼高 - y);
      if (!Number.isFinite(diff)) throw Error("Invalid ground measurement " + id);
      if (!stand || diff > 0.04) {
        rejected.push({ id, stand, surface: ground });
        continue;
      }
      field.rooms(x, z, raise, true, false);
      field.overview(false);
      if (lights.shadows(x, z, false, true, false)) renderer.shadowMap.needsUpdate = true;
      const inside = z >= gym.back && courtFloor(x, z) !== undefined;
      field.tick(0, false, camera, inside);
      renderer.render(scene, camera);
      if (renderer.getContext().isContextLost()) throw Error("Lost WebGL context");
      const meta = {
        camera: arrayOf(camera.matrixWorld),
        projection: arrayOf(camera.projectionMatrix),
        up: arrayOf(camera.up),
        stand,
        eyeError: diff,
        zones: [...field.present].sort(),
        room: field.activeRoom() ?? null,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        viewport: [w, h],
        revision: T.REVISION,
      };
      const image = await new Promise((resolve) =>
        renderer.domElement.toBlob(resolve, "image/png"),
      );
      if (!image?.size) throw Error("No canvas " + id);
      queue.push(
        fetch("/review/frame/" + id, {
          method: "POST",
          headers: { "Content-Type": "image/png", "X-Camera": JSON.stringify(meta) },
          body: image,
        }).then(async (r) => {
          if (!r.ok) throw Error(await r.text());
        }),
      );
      if (queue.length >= 3) await Promise.all(queue.splice(0));
      n++;
    }
  await Promise.all(queue);
  renderer.dispose();
  status.textContent = "已拍摄日间材质 " + n + " 个机位";
  if (rejected.length) {
    status.textContent += "，站位未通过 " + rejected.map((r) => r.id).join("、");
    return { n, rejected };
  }
  return { n, pass: "walk" };
}
