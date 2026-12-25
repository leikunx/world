// Browser-only production scene check. The reference data is never imported
// by the game. Compare unoccluded world centres separately from rendered leaves.
import * as T from "three";
import { fitnessProjection } from "./fitness-projection.mjs";
import { checkCasePages } from "./case-pages.mjs";
import { visibleCrowns } from "./visible-crowns.mjs";
import { campus } from "../src/campus";
import { lighting } from "../src/light";
import { allowed, surface } from "../src/navigation";
import { sportsPhoto, pixel } from "./sports-photo";
import { photoTrees } from "../src/plantings";
import shots from "../../../test/实景增补/场景验收.json";

import bend from "../../../test/实景增补/S35-南弯道变迁.json";
import west from "../../../test/实景增补/S36-西侧树列.json";
import lakeside from "../../../test/实景增补/S33-屈子湖北岸.json";
import under from "../../../test/实景增补/S33-林下复查.json";
import wide from "../../../test/实景增补/S32-门廊全幅.json";
import gallery from "../../../test/实景增补/S32-木刻展廊站位.json";
import eye from "../../../test/dataset/034-四箴堂木刻展廊/02-标准视图/06-第一人称/相机参数.json";

import gym from "../../../test/实景增补/2012西南健身区.json";
import anniversary from "../../../test/实景增补/2013校庆复核机位.json";

const pose = ([编号, ...站位及朝向]) => ({ 编号, 站位及朝向 });
const cases = [
  ...shots.场景.map((s) =>
    s.编号 === "S32"
      ? { ...s, 视角: [pose(wide.视角), ...s.视角, pose([gallery.编号, eye.位置[0], eye.位置[2]])] }
      : s.编号 === "S33"
        ? {
            ...s,
            视角: [
              ...s.视角,
              ...under.视角.map(([id, , ...q]) => pose([id, ...q])),
              ...lakeside.视角.map(pose),
            ],
          }
        : s,
  ),
  ...[bend, west, gym, anniversary].map((s) => ({ 编号: s.编号, 视角: s.视角.map(pose) })),
];
export async function capture(low, range, send) {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  document.body.appendChild(renderer.domElement);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, 1, 0.12, 1070);
  const lights = lighting(scene, low);
  const field = campus(scene, renderer, camera, low, () => {});
  await document.fonts.ready;
  await field.base();
  await field.all();
  lights.set(false);
  field.dusk(false);
  const checks = [];
  for (const s of cases) {
    if (s.编号 === "S34" || !range.includes(s.编号)) continue;
    for (const spec of s.视角) {
      const id = spec.编号,
        photo = ["S33-01", "S35-01", "S36-01"].includes(id),
        wideHall = id === "S32-07",
        square = id === "S32-01",
        west = id === gallery.编号;
      const w = west ? eye.分辨率[0] : photo ? 800 : square ? 640 : wideHall ? 750 : 960,
        h = west ? eye.分辨率[1] : photo ? 533 : square ? 640 : wideHall ? 563 : 540;
      const [x, z, heading, pitch, rise] = photo ? [-106.6, -64.2, 0, 0, 72] : spec.站位及朝向;
      if (photo) camera.copy(sportsPhoto());
      else if (west) {
        // Use the walker's actual floor. Compare this separate material study
        // against the section in photo-review, never against a moved CAD eye.
        [camera.near, camera.far] = eye.裁面;
        camera.aspect = w / h;
        camera.fov = eye.垂直视野度;
        camera.position.set(x, surface(x, z) + eye.眼高, z);
        camera.up.fromArray(eye.上方向);
        const [tx, ty, tz] = eye.目标;
        camera.lookAt(tx, ty + camera.position.y - eye.位置[1], tz);
        camera.updateProjectionMatrix();
      } else {
        camera.near = 0.12;
        camera.far = 1070;
        camera.fov = id === "Y12-01" ? gym.相机.首帧垂直视野 : wideHall ? 47.5 : 57;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        camera.position.set(x, (rise ? 0.12 + rise : surface(x, z)) + 1.7, z);
        camera.rotation.set((pitch * Math.PI) / 180, (-heading * Math.PI) / 180, 0, "YXZ");
      }
      renderer.setSize(w, h, false);
      await field.required(x, z, !!rise, rise);
      // Stage the widest entrance first. Rendering the interior study before it
      // used to conceal a missing gallery on a direct visit from the catalogue.
      if ((wideHall || square || west) && !scene.getObjectByName("四箴堂 · 首层公共区"))
        throw Error("Missing lobby at " + id);
      const legal = photo || allowed(x, z, rise);
      if (!legal) throw Error("Unavailable view " + id);
      field.overview(false);
      field.rooms(x, z, 0, !rise, false);
      if (lights.shadows(x, z, rise > 39, true, false)) renderer.shadowMap.needsUpdate = true;
      if (photo) lights.afternoon();
      if (s.编号 === "Y12") lights.winterLight();
      field.tick(0, false, camera, false);
      renderer.render(scene, camera);
      if (renderer.getContext().isContextLost()) throw Error("WebGL context lost");
      const check = {
        id,
        w,
        h,
        legal,
        position: camera.position.toArray(),
        matrix: camera.matrixWorld.toArray(),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      };
      const snapshot = async (name) => send(name, renderer.domElement.toDataURL("image/png"));
      await snapshot(id);
      if (id === "S32-05") check.pages = checkCasePages(scene, renderer);
      if (west) check.projection = camera.projectionMatrix.toArray();
      if (id === "Y12-01") check.controls = fitnessProjection(scene, camera);
      if (square) {
        lights.set(true);
        field.dusk(true);
        lights.shadows(x, z, false, true);
        renderer.shadowMap.needsUpdate = true;
        field.tick(0, true, camera, false);
        renderer.render(scene, camera);
        await snapshot(id + "-dusk");
        lights.set(false);
        field.dusk(false);
      }
      if (photo) {
        const stems = [],
          v = new T.Vector3(),
          m = new T.Matrix4();
        field.trees.traverseVisible((mesh) => {
          if (!mesh.isInstancedMesh || !mesh.name.includes(" · branch · ")) return;
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, m);
            v.setFromMatrixPosition(m.premultiply(mesh.matrixWorld));
            if (v.y < 0.9) stems.push([v.x, v.y, v.z]);
          }
        });
        check.trees = photoTrees.map((t) => {
          const stem = stems.find(
            ([x, y, z]) =>
              Math.abs(x - t.x) + Math.abs(z - t.z) < 0.0001 &&
              Math.abs(y - (t.y + 0.235)) < 0.0001,
          );
          if (!stem) throw Error("Visible root missing " + t.plot + "-" + t.number);
          return {
            id: t.number ? t.plot + t.number : t.plot + "-" + t.seed,
            group: t.plot,
            stem,
            metres: [t.x, t.z, t.h, t.r],
            pixel: pixel(camera, t.x, t.y + 0.655 * t.h, t.z),
          };
        });
        if (id === "S33-01" || id === "S35-01") {
          check.foliage = visibleCrowns(scene, camera, renderer, low, w, h);
        }
        field.trees.visible = false;
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, camera);
        await snapshot(id + "-bare");
        const verges = scene.getObjectByName("街区植被");
        if (!verges) throw Error("District missing from aerial");
        verges.visible = false;
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, camera);
        await snapshot(id + "-winter");
        verges.visible = true;
        field.trees.visible = true;
        lights.set(false);
      }
      if (s.编号 === "Y12") lights.set(false);
      checks.push(check);
    }
  }
  renderer.dispose();
  renderer.domElement.remove();
  return checks;
}

// Walk to the selected tree with the same camera and clearances as the
// player. A projected centre alone cannot detect a wall in front of it.
export async function trunks(low, send, ids) {
  const { crownStops } = await import("../src/crown-walk");
  const w = 480,
    h = 270;
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, w / h, 0.12, 1070);
  const lights = lighting(scene, low);
  const field = campus(scene, renderer, camera, low, () => {});
  await field.base();
  await field.all();
  lights.set(false);
  field.dusk(false);
  const seen = [];
  for (const { id, x, z, heading, pitch } of crownStops) {
    if (ids.length && !ids.includes(id)) continue;
    await field.required(x, z, false, 0);
    if (!allowed(x, z)) throw Error("Unavailable ground entry " + id);
    camera.position.set(x, surface(x, z) + 1.7, z);
    camera.rotation.set(T.MathUtils.degToRad(pitch), -T.MathUtils.degToRad(heading), 0, "YXZ");
    field.overview(false);
    field.rooms(x, z, 0, true, false);
    if (lights.shadows(x, z, false, true, false)) renderer.shadowMap.needsUpdate = true;
    field.tick(0, false, camera, false);
    renderer.render(scene, camera);
    await send(id, renderer.domElement.toDataURL("image/png"));
    const leaf = visibleCrowns(scene, camera, renderer, low, w, h).find(
      (e) => e.id === id.slice(5),
    );
    if (!leaf) throw Error("Unidentified tree " + id);
    seen.push({ id, x, z, heading, pitch, leaf });
  }
  renderer.dispose();
  return seen;
}
