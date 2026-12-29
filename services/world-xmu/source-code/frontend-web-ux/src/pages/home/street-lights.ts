import * as T from "three";
import type { Campus } from "./campus";
import { studyLight } from "./light-study";
import { terrainHeight } from "./relief";
import { paintPaw } from "./street-art";

// Projected light stays with the grade, including at the bend. One geometry
// per neighbourhood, no point lights, shadow passes or per-lamp callbacks.
export function streetLights(c: Campus, market: boolean) {
  const lamps: T.Matrix4[] = [];
  const positions: number[] = [],
    uv: number[] = [],
    faces: number[] = [];
  function bulb(x: number, y: number, z: number, r: number, h: number) {
    const p = c.project(x, z);
    lamps.push(new T.Matrix4().makeScale(r, h, r).setPosition(p.x, c.base! + y, p.z));
  }
  function pool(x: number, z: number, w: number, d: number, style: 0 | 1 | 2 = 0) {
    const cols = Math.ceil(w / 0.58),
      rows = Math.ceil(d / 0.58);
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const a = i / cols,
          b = j / rows;
        const p = c.project(x + (a - 0.5) * w, z + (b - 0.5) * d);
        const k = positions.length / 3;
        positions.push(p.x, terrainHeight(p.x, p.z) + 0.049, p.z);
        uv.push((style + 0.006 + 0.988 * b) / 3, a);
        if (i && j) faces.push(k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1);
      }
  }
  function finish(group: T.Group) {
    const skin = new T.MeshBasicMaterial();
    const bulbs = new T.InstancedMesh(
      new T.SphereGeometry(1, c.high ? 14 : 8, c.high ? 9 : 5),
      skin,
      lamps.length,
    );
    lamps.forEach((m, i) => bulbs.setMatrixAt(i, m));
    bulbs.name = "街灯";
    group.add(bulbs);
    const sheet = document.createElement("canvas");
    sheet.width = 768;
    sheet.height = 256;
    const ctx = sheet.getContext("2d")!;
    const radial = ctx.createRadialGradient(128, 128, 0, 128, 128, 126);
    radial.addColorStop(0, market ? "#ffe0a1bb" : "#ffc3809c");
    radial.addColorStop(0.38, "#ffae6b5c");
    radial.addColorStop(1, "#ffb06600");
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, 256, 256);
    if (!market)
      for (const j of [1, 2]) {
        const centre = 128 + 256 * j;
        const tone = j === 1 ? "#fc8435" : "#ffda53";
        ctx.fillStyle = "#ffebbf";
        ctx.shadowColor = tone;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(centre, 128, 109, 0, 2 * Math.PI);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = tone;
        ctx.beginPath();
        ctx.arc(centre, 128, 94, 0, 2 * Math.PI);
        ctx.fill();
        paintPaw(ctx, centre, 119, 0.92, "#fff4d7");
        paintPaw(ctx, centre - 38, 174, 0.32, "#ffedd1");
        paintPaw(ctx, centre + 38, 178, 0.3, "#ffedd1");
      }
    const map = new T.CanvasTexture(sheet);
    map.colorSpace = T.SRGBColorSpace;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(faces);
    const mat = new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
    const carpet = new T.Mesh(geo, mat);
    carpet.name = market ? "摊前灯光" : "灯笼与脚印灯";
    carpet.userData.ground = true;
    group.add(carpet);
    // These close-ups have their own batch. Avoid the campus masonry shader
    // that treats blue paint as illuminated windows and adds stone to faces.
    const paint = new T.MeshLambertMaterial();
    paint.customProgramCacheKey = () => "street-painted";
    paint.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        totalEmissiveRadiance *= diffuseColor.rgb * (.84 + .16 * normal.y);`,
      );
    };
    group.traverse((m) => {
      if (
        m instanceof T.InstancedMesh &&
        m.material instanceof T.MeshLambertMaterial &&
        m.material.userData.surface === "masonry"
      )
        m.material = paint;
    });
    let last = -1;
    return () => {
      const power = studyLight.nightWeight.value + 0.4 * studyLight.amberWeight.value;
      if (last === power) return;
      last = power;
      carpet.visible = power > 0;
      mat.opacity = (market ? 0.62 : 0.85) * power;
      skin.color.set(market ? "#fff2d2" : "#f27234").multiplyScalar(0.69 + 1.04 * power);
      paint.emissive.set(market ? "#ffdfbd" : "#ffd7a6");
      paint.emissiveIntensity = market ? 0.16 + 0.69 * power : 0.055 + 0.31 * power;
    };
  }
  return { bulb, pool, finish };
}
export type StreetLights = ReturnType<typeof streetLights>;
