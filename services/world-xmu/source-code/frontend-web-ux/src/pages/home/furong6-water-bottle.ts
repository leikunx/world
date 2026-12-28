import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Neutral PET bottle, in metres, with a small inward lip at the opening.
type Ring = readonly [radius: number, height: number, color: string];
const body: readonly Ring[] = [
  [0, 0.007, "#6b9cb1"],
  [0.022, 0.002, "#7da6b6"],
  [0.029, 0, "#b4d6df"],
  [0.032, 0.011, "#d8eff0"],
  [0.032, 0.021, "#a5c8d5"],
  [0.029, 0.029, "#82aebf"],
  [0.032, 0.034, "#d9edf0"],
  [0.0315, 0.045, "#aed3df"],
  [0.03, 0.05, "#9dc0d0"],
  [0.032, 0.056, "#d4e8ef"],
  [0.032, 0.071, "#bad5dc"],
  [0.0323, 0.0715, "#f4f3de"],
  [0.0323, 0.089, "#f4f3de"],
  [0.0323, 0.0895, "#4b99ad"],
  [0.0323, 0.103, "#4b99ad"],
  [0.0323, 0.1035, "#e7f3ec"],
  [0.0323, 0.126, "#e7f3ec"],
  [0.032, 0.1265, "#8ab7ca"],
  [0.032, 0.148, "#c2dde5"],
  [0.03, 0.158, "#e2f3f2"],
  [0.024, 0.173, "#accfdb"],
  [0.014, 0.189, "#8eb7c6"],
  [0.013, 0.198, "#a5ccd8"],
  [0.0134, 0.205, "#d0e8ea"],
  [0.009, 0.205, "#9ebac1"],
  [0.009, 0.182, "#698b9a"],
  [0, 0.182, "#698b9a"],
];
const cap: readonly Ring[] = [
  [0.0137, 0.199, "#28607f"],
  [0.0166, 0.199, "#3b8ea9"],
  [0.017, 0.204, "#306789"],
  [0.0162, 0.211, "#3586a7"],
  [0.015, 0.22, "#52a5bd"],
  [0, 0.22, "#5bafc4"],
];
const segments = 12;

function lathe(profile: readonly Ring[], ridged = false) {
  const geometry = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    segments,
  );
  const colors = new Float32Array((segments + 1) * profile.length * 3);
  const palette = profile.map(([, , hex]) => new T.Color(hex));
  for (let angle = 0; angle <= segments; angle++) {
    for (const [ring, color] of palette.entries()) {
      const shade = ridged && ring > 0 && ring < 4 && angle % 2 ? 0.8 : 1;
      const index = (angle * profile.length + ring) * 3;
      colors[index] = color.r * shade;
      colors[index + 1] = color.g * shade;
      colors[index + 2] = color.b * shade;
    }
  }
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  return geometry;
}

function bottleParts() {
  return {
    body: lathe(body),
    cap: lathe(cap, true),
    finish: new T.MeshPhongMaterial({ vertexColors: true, shininess: 58, specular: "#cff4f5" }),
  };
}

let parts: ReturnType<typeof bottleParts> | undefined;
let stock: T.BufferGeometry | undefined;

export function waterBottleStock() {
  if (!stock) {
    const model = (parts ??= bottleParts());
    stock = mergeGeometries([model.body, model.cap])!;
    stock.userData.finish = model.finish;
  }
  return stock;
}

export function waterBottle() {
  const model = (parts ??= bottleParts());
  const held = new T.Group();
  held.name = "furong6-water-bottle";
  const shell = new T.Mesh(model.body, model.finish);
  const lid = new T.Mesh(model.cap, model.finish);
  shell.name = "furong6-water-body";
  lid.name = "furong6-water-cap";
  held.add(shell, lid);
  return held;
}
