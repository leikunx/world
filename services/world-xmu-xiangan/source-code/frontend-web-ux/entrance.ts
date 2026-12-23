import * as T from "three";
import { studyPlaza } from "./study-plaza";
import { drape } from "./terrain";
import { elevation } from "./elevation";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function plaqueTexture(text = "厦门大学") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#8d4938";
  ctx.fillRect(0, 0, 256, 1024);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#ca9c60";
  ctx.strokeRect(12, 12, 232, 1000);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffe2a8";
  ctx.font = 'bold 175px "STKaiti","KaiTi",serif';
  [...text].forEach((glyph, i) => ctx.fillText(glyph, 128, 177 + i * 224));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export function entrance(scene: T.Scene, model: T.Group, map: T.Texture | null = plaqueTexture()) {
  // Bridge the narrow grass median between the two paved sections. The
  // same draped strip supports vehicle wheels, footsteps and cast shadows.
  const approach = new T.Mesh(
    drape(new T.BoxGeometry(29, 0.48, 14, 12, 1, 10).translate(-50, 0.128, 350)),
    new T.MeshStandardMaterial({ color: 0xb8b4a7, name: "eee5ce", roughness: 0.86 }),
  );
  approach.name = "SouthEntryPavers";
  approach.receiveShadow = true;
  model.add(approach);
  const monument = studyPlaza(model);
  for (const side of [-1, 1]) {
    const texture = side === 1 || !map ? map : plaqueTexture("翔安校区");
    const plaque = new T.Mesh(
      new T.PlaneGeometry(2.86, 9.8),
      new T.MeshStandardMaterial({ map: texture, roughness: 0.64 }),
    );
    plaque.position.set(-50 + 19.5 * side, elevation(-50, 310) + 6.46, 313.27);
    plaque.name = side === 1 ? "Gate_Plaque" : "Gate_Campus";
    scene.add(plaque);
  }
  const posts: T.BufferGeometry[] = [],
    lights: T.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = 341 - i * 21,
        x = -67 + (z - 180) * 0.105 + side * 23;
      if (Math.abs(z - 310) < 9) continue;
      const h = elevation(x, z);
      posts.push(
        new T.CylinderGeometry(0.07, 0.13, 5, 10).translate(x, h + 2.45, z),
        new T.CylinderGeometry(0.19, 0.27, 0.82, 12).translate(x, h + 0.4, z),
        new T.CylinderGeometry(0.12, 0.42, 0.23, 12).translate(x, h + 5.64, z),
        new T.CylinderGeometry(0.32, 0.23, 0.14, 12).translate(x, h + 4.98, z),
      );
      lights.push(new T.CylinderGeometry(0.29, 0.23, 0.51, 10).translate(x, h + 5.27, z));
    }
  }
  const metal = new T.Mesh(
    mergeGeometries(posts),
    new T.MeshStandardMaterial({ color: 0x443e37, metalness: 0.35, roughness: 0.52 }),
  );
  metal.castShadow = metal.receiveShadow = true;
  metal.name = "Gate_Posts";
  const lanterns = new T.Mesh(
    mergeGeometries(lights),
    new T.MeshStandardMaterial({ color: 0xfff3d9, emissive: 0x594627 }),
  );
  lanterns.name = "Gate_Lanterns";
  scene.add(metal, lanterns);
  return monument;
}
