import * as T from "three";
import { seeded } from "./site";
import { paint } from "./materials";

function skydome(amber: boolean) {
  const r = seeded(98);
  const txt = paint(1536, 768, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h * 0.62);
    for (const [x, day, dusk] of [
      [0, "#1767bb", "#122140"],
      [0.44, "#3889cd", "#404669"],
      [0.66, "#74b8e8", "#996977"],
      [0.802, "#d5e7f2", "#ffbe85"],
      [1, "#fcf1dd", "#d96949"],
    ] as const)
      grad.addColorStop(x, amber ? dusk : day);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    // A soft veil and a denser scalloped edge share one equirectangular
    // texture. Wrap every lobe at the seam for the east-facing return walk.
    for (let j = 0; j < 37; j++) {
      const x = r() * w,
        y = (0.15 + r() * 0.339) * h,
        k = 5 + r() * 30;
      for (let i = 0; i < 20; i++) {
        const xx = x + (r() - 0.5) * k * 5,
          yy = y - (0.95 - Math.abs((xx - x) / k) * 0.3) * r() * k * 0.7;
        const rad = k * (0.29 + r() * 0.8);
        for (const a of [xx, xx - w, xx + w]) {
          if (a < -rad * 1.8 || a > w + rad * 1.8) continue;
          g.save();
          g.translate(a, yy);
          g.scale(1.46, 0.74);
          const cloud = g.createRadialGradient(0, -0.09 * rad, 0, 0, 0, rad);
          cloud.addColorStop(0, amber ? "#ffbb9138" : "#fffefd44");
          cloud.addColorStop(0.48, amber ? "#f6c9a421" : "#edf7ff2c");
          cloud.addColorStop(1, "#fff0");
          g.fillStyle = cloud;
          g.fillRect(-rad, -rad, 2 * rad, 2 * rad);
          // Keep a flat cloud base and let the sun catch the broken upper edge.
          const rim = g.createRadialGradient(0, -rad * 0.32, 0, 0, -rad * 0.11, rad * 0.55);
          rim.addColorStop(0, amber ? "#ffcf9f5c" : "#fffffa70");
          rim.addColorStop(0.44, amber ? "#f7ae873c" : "#f8fcff50");
          rim.addColorStop(0.81, amber ? "#af71692f" : "#b2d1e02d");
          rim.addColorStop(1, "#fff0");
          g.fillStyle = rim;
          g.fillRect(-rad * 0.6, -rad * 0.69, 1.2 * rad, rad * 1.16);
          g.restore();
        }
      }
    }
  });
  txt.wrapS = T.RepeatWrapping;
  return txt;
}
// Keep the sky in the same draw list as the buildings. The reflection can
// compile its linear colour variant before the first frame at the water.
function skyMesh(map: T.Texture) {
  const geo = new T.SphereGeometry(900, 48, 24);
  const uv = geo.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      map,
      depthWrite: false,
      side: T.BackSide,
      fog: false,
      toneMapped: false,
    }),
  );
  mesh.material.name = "sky";
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    mesh.matrixWorld.copyPosition(camera.matrixWorld);
  };
  return mesh;
}
export function lighting(scene: T.Scene, low: boolean) {
  const sky = new T.HemisphereLight(0xecf6ff, 0xfadbc2, 1.86);
  const sun = new T.DirectionalLight(0xffebc9, 2.04);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(low ? 1024 : 2048);
  sun.shadow.bias = -0.00011;
  sun.shadow.normalBias = 0.036;
  sun.shadow.radius = 1.55;
  const fill = new T.DirectionalLight(0xd3e6ff, 0.47);
  fill.position.set(-5, 7, 6);
  const fog = new T.FogExp2(0xd9e6ed, 0.0026);
  const day = skydome(false);
  const dome = skyMesh(day);
  const paper = new T.Color(0xedece4);
  let sunset: T.Texture | undefined,
    lastX = Infinity,
    lastZ = Infinity,
    lit = false,
    wide = false;
  scene.add(sky, sun, sun.target, fill, dome);
  scene.background = paper;
  scene.fog = fog;
  function set(dusk: boolean) {
    lit = dusk;
    scene.userData.dusk = dusk;
    dome.material.map = dusk ? (sunset ??= skydome(true)) : day;
    sky.color.setHex(dusk ? 0xc7c5eb : 0xeef6ff);
    sky.groundColor.setHex(dusk ? 0xb47769 : 0xe2dae1);
    sky.intensity = dusk ? 1.04 : 1.49;
    sun.color.setHex(dusk ? 0xffb077 : 0xffedcd);
    sun.intensity = dusk ? 2.17 : 2.76;
    fill.intensity = dusk ? 0.23 : 0.36;
    fog.density = 0.0026;
    fog.color.setHex(dusk ? 0xf6b38a : 0xdae7ef);
    lastX = Infinity;
  }
  function shadows(x: number, z: number, map: boolean, force = false, bird = false) {
    dome.visible = !bird;
    const extent = map ? 246 : low ? 52 : 73;
    fog.density = map ? 0.00042 : lit ? 0.003 : 0.002;
    if (!force && Math.hypot(lastX - x, lastZ - z) < 21 && wide === map) return false;
    wide = map;
    const centerX = map ? 0 : Math.round(x / 8) * 8,
      centerZ = map ? 0 : Math.round(z / 8) * 8;
    lastX = x;
    lastZ = z;
    Object.assign(sun.shadow.camera, {
      left: -extent,
      right: extent,
      bottom: -extent,
      top: extent,
      near: 1,
      far: 820,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.set(centerX, 0, centerZ);
    sun.position.set(centerX + (lit ? -285 : 224), lit ? 134 : 259, centerZ + (lit ? 210 : 235));
    sun.shadow.needsUpdate = true;
    return true;
  }
  set(false);
  // Oblique study only. The lit rear of the stand and the tree-pit shadows
  // indicate side light from the west. The capture time is not known.
  function afternoon() {
    sun.position.set(-325, 388, 33);
    sun.intensity = 3.12;
    sun.color.setHex(0xfff6e7);
    sky.intensity = 1.43;
    sky.groundColor.setHex(0xd2d9e2);
    fog.density = 0.00063;
    sun.shadow.needsUpdate = true;
  }
  // Diffuse winter daylight for the filmed exercise area. This preset is
  // confined to the dated study. The walking scene uses the visitor's time.
  function winterLight() {
    sun.position.copy(sun.target.position).add(new T.Vector3(-74, 235, -182));
    sun.intensity = 1.24;
    sun.color.setHex(0xfffdf9);
    sky.intensity = 2.42;
    sky.groundColor.setHex(0xe8eeef);
    fill.intensity = 0.84;
    fog.color.setHex(0xeff5fa);
    fog.density = 0.0107;
    sun.shadow.needsUpdate = true;
  }
  return { set, shadows, afternoon, winterLight };
}
