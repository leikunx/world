import { southRoad } from "./south-road";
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
  // Flare the two shoulders of the paved connection. Outside the gate
  // opening the grass sits 43 cm below both asphalt surfaces.
  const shoulders = [];
  for (const side of [-1, 1]) {
    const span = 44;
    const surface = new T.PlaneGeometry(span, 30, 44, 30).rotateX(-Math.PI / 2);
    const p = surface.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const lateral = span / 2 + side * p.getX(i);
      const x = -50 + side * (14.5 + lateral);
      const z = 350 + p.getZ(i);
      const plazaEdge = 350.568 - ((x + 97.68) * 10.14) / 96.47;
      const roadEdge =
        side < 0
          ? 353.65 - ((x + 51.95) * 65.22) / 300.97
          : 353.68 - ((x + 52.06) * 55.14) / 400.99;
      const outside =
        side < 0 ? -97.68 + (z - 350.568) * 0.105 - x : x + 1.21 - (z - 340.43) * 0.105;
      const plazaDistance = Math.hypot(Math.max(0, outside), Math.max(0, z - plazaEdge));
      const distance = Math.min(lateral, plazaDistance, Math.max(0, roadEdge - z));
      const drop = Math.max(0, distance - 0.3) * 0.12;
      const fade = Math.max(
        T.MathUtils.smoothstep(lateral, 40, 44),
        1 - T.MathUtils.smoothstep(z, 335, 340),
        T.MathUtils.smoothstep(z, 363, 365),
      );
      const y = T.MathUtils.lerp(Math.max(-0.1, 0.368 - drop), -0.1, fade);
      p.setXYZ(i, x, y, z);
    }
    shoulders.push(drape(surface));
    // Extend the verge beyond the plaza. Bury the inner edge under
    // the asphalt to avoid a coplanar strip along the carriageway.
    const endX = side < 0 ? -352.92 : 348.93;
    const startX = -50 + side * 49;
    const verge = new T.PlaneGeometry(1, 5, Math.ceil(Math.abs(endX - startX) / 2), 10).rotateX(
      -Math.PI / 2,
    );
    const v = verge.attributes.position;
    for (let i = 0; i < v.count; i++) {
      const x = T.MathUtils.lerp(Math.min(startX, endX), Math.max(startX, endX), 0.5 + v.getX(i));
      const edge =
        side < 0
          ? 353.65 - ((x + 51.95) * 65.22) / 300.97
          : 353.68 - ((x + 52.06) * 55.14) / 400.99;
      const depth = 2 - v.getZ(i);
      const y = 0.332 - Math.max(0, depth - 0.2) * 0.115;
      v.setXYZ(i, x, y, edge - depth);
    }
    shoulders.push(drape(verge));
  }
  const flares = new T.Mesh(mergeGeometries(shoulders), approach.material);
  flares.name = "SouthEntryShoulders";
  flares.receiveShadow = true;
  model.add(flares);
  scene.add(southRoad(), southRoad(true));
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

export function gateLayers(fixtures: T.Scene) {
  const nearby = new T.Group();
  nearby.name = "SouthGateNearby";
  fixtures.add(nearby);
  function update(white: boolean, close: boolean) {
    const showNearby = !white && close;
    const changed = fixtures.visible !== !white || nearby.visible !== showNearby;
    fixtures.visible = !white;
    nearby.visible = showNearby;
    return changed;
  }
  return { nearby, update };
}
