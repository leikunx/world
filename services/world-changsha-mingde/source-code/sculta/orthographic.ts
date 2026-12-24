// Local review tool. These are the exact Sculta parts, instances and materials
// used by the walk. No reference image is imported or mapped onto the geometry.
import * as T from "three";
import { solidParts } from "./parts";
import { Builder, Library } from "../frontend-web-ux/src/kit";
import { entrance, tower } from "../frontend-web-ux/src/gate";
import { arena } from "../frontend-web-ux/src/sports";
import { classroom } from "../frontend-web-ux/src/architecture";
import { wings, findPlace } from "../frontend-web-ux/src/site";

const buildings = {
  gate: { yaw: Math.PI / 2, add: entrance },
  clock: { yaw: Math.PI / 2, add: tower },
  library: {
    yaw: 0,
    add(b: Builder) {
      const i = wings.findIndex((w) => w[0] === "图书馆");
      classroom(b, wings[i]!, i);
    },
  },
  gym: { yaw: Math.PI, add: arena },
};
type Id = keyof typeof buildings;
const lib = new Library();
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const card = document.createElement("canvas");
card.width = 2400;
card.height = 1440;
const ink = "#273d39",
  red = "#973c2b",
  rule = "#b7b5a6";
const p = card.getContext("2d")!;
function label(x: number, y: number, text: string, size: number, color = ink, bold = false) {
  p.fillStyle = color;
  p.font =
    (bold ? "bold " : "") +
    size +
    "px " +
    (bold ? '"Songti SC", "STSong", serif' : '"PingFang SC", sans-serif');
  p.fillText(text, x, y);
}

export async function plate(id: Id) {
  await lib.load("base");
  if (id === "gym") await lib.load("west");
  const b = new Builder(lib, false);
  const { yaw, add } = buildings[id];
  add(b);
  const name = findPlace(id)!.name;
  const items = new Map(b.items);
  const group = b.build(name);
  group.rotation.y = -yaw;
  group.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(group);
  const center = bounds.getCenter(new T.Vector3());
  const { x: width, y: height, z: depth } = bounds.getSize(new T.Vector3());
  group.position.copy(center).multiplyScalar(-1);
  group.updateMatrixWorld(true);
  const frame = new T.Matrix4().makeTranslation(0, height / 2, 0).multiply(group.matrixWorld);
  const components = solidParts({ items }, frame);
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(0xfff3df, 2.06);
  sun.position.set(-61, 103, 89);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  const size = Math.hypot(width, height, depth) / 2 + 1;
  Object.assign(sun.shadow.camera, {
    left: -size,
    right: size,
    top: size,
    bottom: -size,
    near: 1,
    far: 270,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00011;
  sun.shadow.normalBias = 0.018;
  scene.add(group, sun, new T.HemisphereLight(0xf2f9ff, 0xfff1e3, 2.05));
  const scale = Math.min(2070 / (width + depth), 1130 / (height + depth));
  const span = width * scale,
    high = height * scale,
    deep = depth * scale;
  const x = Math.round((2400 - span - deep - 138) / 2);
  const z = Math.round(x + span + 138);
  const y = Math.round((1440 - high - deep - 132) / 2);
  const lower = Math.round(y + high + 132);
  p.fillStyle = "#fffefa";
  p.fillRect(0, 0, card.width, card.height);
  // First-angle projection. Front and roof share X, side and front share Y.
  function view(
    title: string,
    left: number,
    top: number,
    w: number,
    h: number,
    axis: T.Vector3,
    up = new T.Vector3(0, 1, 0),
  ) {
    const px = Math.ceil(w) + 8,
      py = Math.ceil(h) + 8;
    renderer.setSize(px, py, false);
    const camera = new T.OrthographicCamera(
      -px / 2 / scale,
      px / 2 / scale,
      py / 2 / scale,
      -py / 2 / scale,
      1,
      300,
    );
    camera.position.copy(axis).multiplyScalar(140);
    camera.up.copy(up);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    p.drawImage(renderer.domElement, left - 4, top - 4);
    p.fillStyle = rule;
    p.fillRect(left - 14, Math.round(top + h) + 3, Math.round(w) + 28, 2);
    label(left, top - 25, title, 29, red);
  }
  view("01   正立面", x, y, span, high, new T.Vector3(0, 0, 1));
  view("02   左侧立面", z, y, deep, high, new T.Vector3(-1, 0, 0));
  view("03   屋顶俯视", x, lower, span, deep, new T.Vector3(0, 1, 0), new T.Vector3(0, 0, -1));
  const base = lower + Math.round(deep / 2);
  const length = scale > 34 ? 5 : 10;
  const bar = Math.round(length * scale);
  label(z, base - 137, "明德中学    /    SCULTA", 24, red);
  label(z, base - 68, name, 57, ink, true);
  label(
    z,
    base - 21,
    "宽 " + width.toFixed(1) + "    深 " + depth.toFixed(1) + "    高 " + height.toFixed(1) + " m",
    24,
  );
  label(z, base + 21, "模型估算   ·   非实测", 24);
  p.fillStyle = ink;
  p.fillRect(z, base + 72, bar, 3);
  for (let i = 0; i <= 2; i++) p.fillRect(z + Math.round((i * bar) / 2), base + 58, 3, 18);
  label(z, base + 109, "0", 25);
  label(z + bar - 31, base + 109, length + " m", 25);
  const parts = group.children.reduce((sum, m) => sum + (m as T.InstancedMesh).count, 0);
  for (const mesh of group.children) (mesh as T.InstancedMesh).dispose();
  sun.shadow.dispose();
  return {
    png: card.toDataURL("image/png"),
    front: { x: Math.round(x + span / 2), y: Math.round(y + high / 2) },
    parts,
    components,
    metres: [width, depth, height],
    scale,
  };
}
