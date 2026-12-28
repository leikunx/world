import * as T from "three";
import type { Campus } from "./campus";
import { map, span } from "./geography";
import { hillsideLots } from "./hillside-lots";
import { studyLight } from "./light-study";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import { terrainHeight } from "./relief";
import { residenceFronts, type ResidenceFront } from "./residence-front";
import { buildShijingWayfinding } from "./shijing-wayfinding";

const buildingLots: Record<string, number> = {
  b386918: 459839527,
  b386920: 459839526,
  b386922: 459839525,
  b390588: 560033667,
  b390589: 560033666,
  b390595: 560033665,
  b390597: 560033664,
};

function doorBase(front: ResidenceFront, localSurvey: boolean) {
  if (front.key === "b390590") {
    const [x, z, yaw, , depth] = hillsideLots.b390590!;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const level = (u: number, v: number) => terrainHeight(x + u * c + v * s, z - u * s + v * c);
    return Math.max(
      level(0, -depth / 2) + 0.04,
      level(-1.27, -depth / 2 - 1.8) - 0.144,
      level(1.27, -depth / 2 - 1.8) - 0.144,
    );
  }
  const id = buildingLots[front.key]!;
  const lot = map.buildings.find(([building]) => building === id);
  if (!lot) return;
  const outline = lot[2];
  for (const face of frontagePlan(outline, bayWidth(id), id)) {
    const door = publicPorch(id, face);
    if (door === undefined) continue;
    const x = face.x + Math.cos(face.yaw) * door;
    const z = face.z - Math.sin(face.yaw) * door;
    if (Math.hypot(front.x - x, front.z - z) > 0.02) continue;
    if (localSurvey || !face.entry || door !== face.door) return porchLevel({ ...face, door });
    const center = span(outline);
    return terrainHeight(center.x, center.z);
  }
}

function doorTrim(c: Campus, smaller: boolean) {
  const iron = "#333633";
  const edge = "#7d7767";
  const half = smaller ? 1.065 : 1.29;
  const depth = smaller ? 0.086 : 0.664;
  const top = smaller ? 2.71 : 2.745;
  const bottom = 0.368;
  const height = top - bottom;
  for (const u of [-half, 0, half]) {
    c.box(u, bottom + height / 2, depth, 0.067, height, 0.051, iron);
    c.box(u + 0.017, bottom + height / 2, depth + 0.028, 0.012, height - 0.068, 0.008, edge);
  }
  for (const y of [bottom, top]) c.box(0, y, depth, half * 2 + 0.062, 0.069, 0.055, iron);
  // Keep both glass panes and the existing handles visible on dark nights.
  for (const side of [-1, 1]) {
    c.box((side * half) / 2, bottom + 0.158, depth, half - 0.08, 0.236, 0.043, iron);
    c.box((side * half) / 2, bottom + 0.283, depth, half - 0.08, 0.018, 0.047, edge);
  }
}

function dananGlazing() {
  const material = new T.MeshPhongMaterial({
    color: "#44575c",
    specular: "#677c83",
    shininess: 44,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.nightWeight = studyLight.nightWeight;
    shader.vertexShader =
      "varying vec2 pane;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\npane = uv;");
    shader.fragmentShader =
      "varying vec2 pane; uniform float nightWeight;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 eye = normalize(vViewPosition);
      float rim = pow(1.-clamp(dot(eye,normal),.0,1.),3.);
      vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float sky = smoothstep(-.25,.38,ray.y+.22*(pane.y-.5));
      vec3 dayReflection = mix(vec3(.065,.11,.13),vec3(.29,.46,.61),sky);
      vec3 nightReflection = mix(vec3(.023,.036,.053),vec3(.061,.089,.119),sky);
      vec3 backing = mix(outgoingLight,vec3(.014,.025,.034),nightWeight);
      vec3 reflection = mix(dayReflection,nightReflection,nightWeight);
      vec2 inset = min(pane,1.-pane);
      float gasket = smoothstep(.002,.024,min(inset.x,inset.y));
      outgoingLight = mix(backing,reflection,.32+.42*rim)*mix(.55,1.,gasket);
      #include <opaque_fragment>
      `,
      );
  };
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1.26, 2.36), material, 4);
  mesh.count = 0;
  mesh.name = "大南 5、7 · 门玻璃";
  mesh.receiveShadow = true;
  return mesh;
}

function fitDananPanes(c: Campus, panes: T.InstancedMesh, floor: number) {
  const placement = new T.Matrix4().makeRotationY(c.axis);
  for (const side of [-1, 1]) {
    const u = side * 0.655;
    // Cover the baked glass face in front of its position-hashed lighting.
    // The coating stays behind the door trim and the existing pull handles.
    const pane = c.project(u, 0.646);
    placement.setPosition(pane.x, floor + 1.56, pane.z);
    panes.setMatrixAt(panes.count++, placement);
    c.box(u, 1.125, 0.664, 1.251, 0.066, 0.042, "#333633");
    c.box(u, 1.148, 0.688, 1.22, 0.014, 0.008, "#91836a");
  }
}

export function buildResidenceSigns(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  let dananPanes: T.InstancedMesh | undefined;
  for (const front of Object.values(residenceFronts)) {
    if (!front) continue;
    const floor = doorBase(front, !!c.scene.userData.localSurvey);
    if (floor === undefined) continue;
    c.place(front.x, front.z, front.yaw);
    c.base = floor;
    const smaller = front.key === "b390590";
    doorTrim(c, smaller);
    if (front.key === "b390595" || front.key === "b390597") {
      fitDananPanes(c, (dananPanes ??= dananGlazing()), floor);
    }
    const y = smaller ? 2.6 : 2.968;
    const z = smaller ? 0.15 : 0.691;
    const background = front.name.startsWith("国光") ? "#20392f" : "#473020";
    c.box(0, y, z, 1.41, 0.375, 0.051, "#a58b67");
    // Campus.sign uses a lazy unlit material. Keep a stationary, readable
    // number at dusk without lighting the glass or the rest of the court.
    c.sign(
      front.name.replace(/(\d)$/, " $1"),
      0,
      y,
      z + 0.028,
      1.33,
      0.321,
      background,
      "#fff1cc",
      0,
      front.name + " · 门牌",
    );
  }
  if (dananPanes) c.scene.add(dananPanes);
  buildShijingWayfinding(c);
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.finishKey = finishKey;
  c.rooftop = rooftop;
}
