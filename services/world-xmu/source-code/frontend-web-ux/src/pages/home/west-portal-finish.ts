import * as T from "three";
import { noise } from "./noise";

// Local positions on the concrete face. The horizontal spread is wider near
// the cap and the south return, with open plaster between the two runs.
const roots = [
  [-6.79, -9.02, 5.6, 1.17],
  [-6.79, -8.6, 2.68, 4.24],
  [-6.79, -7.95, 3.02, 1.72],
  [-6.79, -7.1, 2.3, 1.9],
  [-6.79, -5.56, 1.69, 2.51],
  [-6.79, -3.94, 1.46, 2.47],
  [-4.02, -9.4, 1.12, 1.74],
  [1.68, -9.4, -2.65, 2.01],
  [3.94, -9.4, -2.02, 3.11],
  [4.19, -9.4, 0.42, 5.18],
  [5.63, -9.4, -3.3, 3.65],
  [6.79, -8.98, -7.78, 1.14],
  [6.79, -8.45, -5.47, 1.97],
  [6.79, -7.57, -4.38, 2.35],
  [6.79, -6.99, -3.53, 2.82],
  [6.79, -5.63, -1.97, 4.1],
  [6.79, -4.28, -1.62, 2.96],
] as const;

function onWall(x: number, y: number) {
  const h = -y;
  if (h > 9.41 || h < 0 || Math.abs(x) > 6.8) return false;
  // The outer arch follows the Blender profile. Keep a margin around
  // the trim and the four raised characters above its apex.
  if (Math.abs(x) < 1.85 && h > 4.9 && h < 6.03) return false;
  return (x / 4.48) ** 2 + (Math.max(h - 1.24, 0) / 3.95) ** 2 >= 1;
}

export function* paintWestVines(p: CanvasRenderingContext2D, random: () => number) {
  p.lineCap = "round";
  for (const [x, y, span, drop] of roots) {
    yield;
    const phase = random() * Math.PI * 2;
    const points = 14 + Math.round(drop * 3 + Math.abs(span));
    const thickness = 0.026 + random() * 0.019;
    let u: number = x;
    let v: number = y;
    for (let i = 1; i <= points; i++) {
      const t = i / points;
      const a = phase + t * 8.7;
      const nextX = x + t * span + Math.sin(a) * 0.24 * Math.sin(Math.PI * t);
      const nextY = y + t * drop + Math.sin(a * 1.68) * 0.14 * Math.sin(Math.PI * t);
      if (!onWall(nextX, nextY)) break;
      const gauge = thickness * (1 - 0.85 * t);
      p.strokeStyle = "#51423550";
      p.lineWidth = gauge + 0.019;
      p.beginPath();
      p.moveTo(u + 0.017, v + 0.016);
      p.lineTo(nextX + 0.017, nextY + 0.016);
      p.stroke();
      p.strokeStyle = "#594536";
      p.lineWidth = gauge;
      p.beginPath();
      p.moveTo(u, v);
      p.lineTo(nextX, nextY);
      p.stroke();
      u = nextX;
      v = nextY;
      if (i % 2 !== 0) continue;
      const side = random() < 0.5 ? -1 : 1;
      const tipX = u + 0.2 * Math.sign(span) + side * (0.25 + 0.84 * random());
      const tipY = v + 0.14 + 0.51 * random();
      const kneeX = u + 0.58 * (tipX - u);
      const kneeY = v + 0.053 + 0.1 * random();
      if (!onWall(tipX, tipY) || !onWall(kneeX, kneeY)) continue;
      p.strokeStyle = "#705746bb";
      p.lineWidth = 0.008 + gauge * 0.28;
      p.beginPath();
      p.moveTo(u, v);
      p.lineTo(kneeX, kneeY);
      p.lineTo(tipX, tipY);
      p.stroke();
      if ((Math.abs(x) < 5.5 && x !== -4.02) || random() > 0.39) continue;
      for (let leaf = 0; leaf < 3; leaf++) {
        const at = 0.51 + leaf * 0.17;
        const leafX = kneeX + (tipX - kneeX) * at;
        const leafY = kneeY + (tipY - kneeY) * at;
        const tip = side * (0.05 + random() * 0.058);
        if (!onWall(leafX + tip, leafY + 0.086)) continue;
        p.fillStyle = leaf % 2 ? "#57613b" : "#6a7348";
        p.beginPath();
        p.moveTo(leafX, leafY);
        p.lineTo(leafX + tip * 0.77, leafY + 0.012);
        p.lineTo(leafX + tip, leafY + 0.081);
        p.lineTo(leafX + tip * 0.28, leafY + 0.057);
        p.fill();
      }
    }
  }
}

// The portal and trim retain the actual open profile in the GLB. Shade
// their existing reveal surfaces from the lit face toward the bore.
export function westPortalFinish(map?: T.CanvasTexture) {
  const mat = map
    ? new T.MeshLambertMaterial({ map, emissive: 0x080908 })
    : new T.MeshLambertMaterial({ color: "#b66b52" });
  mat.customProgramCacheKey = () => (map ? "furong-west-wall" : "furong-west-arch");
  mat.onBeforeCompile = (shader) => {
    const varyings = "varying vec3 vPortalPoint;\nvarying float vPortalFace;\n";
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vPortalPoint = position;
         vPortalFace = abs(normal.z);`,
      );
    if (!map) shader.uniforms.portalGrain = { value: noise };
    shader.fragmentShader =
      varyings +
      (map ? "" : "uniform sampler2D portalGrain;\n") +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        map
          ? `#include <map_fragment>
             float entranceDaylight = smoothstep(.04, .94, vPortalPoint.z);
             diffuseColor.rgb *= mix(vec3(.18, .22, .25), vec3(1.), entranceDaylight);`
          : `#include <map_fragment>
             float wear = texture2D(portalGrain, vPortalPoint.xy * .19).r;
             float entranceDaylight = mix(.46, 1., smoothstep(.05, .95, vPortalFace));
             diffuseColor.rgb *= entranceDaylight * mix(.80, 1.09, wear);`,
      );
  };
  return mat;
}
