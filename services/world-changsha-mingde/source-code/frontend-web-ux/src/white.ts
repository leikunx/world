import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { editionQuery } from "./edition";
import { loadMassing } from "./white-model";

const el = (id: string) => document.getElementById(id)!;
el("enter-campus").setAttribute("href", "/?place=gate" + editionQuery);
const save = el("save") as HTMLButtonElement;
const r = new T.WebGLRenderer({ antialias: true });
const canvas = r.domElement;
canvas.tabIndex = 0;
canvas.setAttribute(
  "aria-label",
  "校园白模。方向键旋转，按住 Shift 平移，加减键缩放，Home 重置，2 正俯视，L 切换标注。",
);
document.body.append(canvas);
r.shadowMap.enabled = true;
r.shadowMap.type = T.PCFShadowMap;
r.shadowMap.autoUpdate = false;
const scene = new T.Scene();
const cam = new T.OrthographicCamera(-300, 300, 300, -300, 1, 3000);
scene.background = new T.Color(0xefeee9);
const ctrl = new OrbitControls(cam, canvas);
ctrl.maxPolarAngle = 1.43;
ctrl.minZoom = 0.6;
ctrl.maxZoom = 12;
ctrl.maxTargetRadius = 310;
ctrl.zoomToCursor = true;
ctrl.enabled = false;

const light = new T.DirectionalLight(0xfff5e5, 2.2);
light.position.set(-250, 340, 150);
light.castShadow = true;
Object.assign(light.shadow.camera, {
  left: -260,
  right: 260,
  top: 260,
  bottom: -260,
  near: 5,
  far: 1000,
});
light.shadow.camera.updateProjectionMatrix();
light.shadow.mapSize.set(2048, 2048);
light.shadow.normalBias = 0.18;
light.shadow.bias = -0.00016;
scene.add(light, new T.HemisphereLight(0xf7fbff, 0xc2b8a6, 1.95));

const parcel: T.Vector3[] = [];
const tags = [
  ["东门", 158, 13, -15],
  ["乐诚堂", 42, 28, -28],
  ["田径场", -100, 7, -80],
  ["怀求体育馆", -53, 20, 30],
  ["学生宿舍", 90, 27, 100],
  ["屈子湖", 139, 11, -98],
] as const;
const labels = tags.map(([name, x, y, z]) => {
  const tag = document.createElement("span");
  tag.textContent = name;
  tag.className = "tag";
  tag.hidden = true;
  document.body.append(tag);
  return { anchor: new T.Vector3(x, y, z), tag, width: 0, height: 0 };
});
const header = document.querySelector("header")!;
const legend = el("legend");
const overlay = [header, legend, document.querySelector("nav")!, document.querySelector("footer")!];
const preset = new T.Quaternion();
let blocks: DOMRect[] = [];
let show = true,
  topView = false,
  manual = false,
  updating = false;
let north = 0,
  bar = 0,
  legendWidth = 0;

function annotate() {
  // The camera is orthographic. Project the -Z true north vector into
  // screen space and use horizontal ground distances for the metre bar.
  const axis = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion.clone().invert());
  north = Math.atan2(axis.x, axis.y);
  el("needle").setAttribute("transform", "rotate(" + T.MathUtils.radToDeg(north) + ")");
  el("north").setAttribute("x", String(23 * Math.sin(north)));
  el("north").setAttribute("y", String(-23 * Math.cos(north)));
  const pixels = (innerWidth * cam.zoom) / (cam.right - cam.left);
  const max = legendWidth / pixels;
  const unit = 10 ** Math.floor(Math.log10(max));
  const metres = Number((unit * (max / unit >= 5 ? 5 : max / unit >= 2 ? 2 : 1)).toPrecision(2));
  bar = metres * pixels;
  el("scale").style.width = bar + "px";
  el("scale").textContent = metres + " m";
  const boxes = [...blocks];
  for (const { tag, anchor, width, height } of labels) {
    const p = anchor.clone().project(cam);
    const x = ((1 + p.x) * innerWidth) / 2,
      y = ((1 - p.y) * innerHeight) / 2 - 9;
    const box = new DOMRect(x - width / 2 - 3, y - height - 2, width + 6, height + 11);
    tag.hidden =
      !show ||
      box.left < 0 ||
      box.right > innerWidth ||
      box.top < 0 ||
      box.bottom > innerHeight ||
      boxes.some(
        (q) => box.left < q.right && box.right > q.left && box.top < q.bottom && box.bottom > q.top,
      );
    if (!tag.hidden) {
      tag.style.left = x + "px";
      tag.style.top = y + "px";
      boxes.push(box);
    }
  }
}
function draw() {
  r.render(scene, cam);
  annotate();
}
function pressed(id: string, on: boolean) {
  el(id).classList.toggle("on", on);
  el(id).setAttribute("aria-pressed", String(on));
}

// Frame the actual projected parcel, including a gutter for the title and
// controls on narrow windows. An intentional pan/zoom survives resize.
const extent = new T.Vector3();
function fit() {
  const width = innerWidth,
    height = innerHeight;
  const compact = width < 820 || width / height < 1.42;
  const gutter = compact
    ? Math.max(...blocks.map((b) => (b.top < height / 2 ? b.bottom : height - b.top))) + 8
    : 0;
  const room = Math.max(height * 0.37, Math.min(height * 0.79, height - 2 * gutter));
  const half = Math.max(extent.y / room, extent.x / (width * 0.89)) / 2;
  cam.left = -width * half;
  cam.right = -cam.left;
  cam.top = height * half;
  cam.bottom = -cam.top;
  cam.updateProjectionMatrix();
  draw();
}
function home(top: boolean) {
  if (!ctrl.enabled) return;
  topView = top;
  manual = false;
  const narrow = innerWidth / innerHeight < 0.82;
  const direction = top
    ? new T.Vector3(0, 1, 0.00001)
    : new T.Vector3(335, narrow ? 750 : 545, 473).normalize();
  cam.position.copy(direction).multiplyScalar(760);
  cam.lookAt(0, 0, 0);
  const inverse = cam.quaternion.clone().invert();
  const box = new T.Box3().setFromPoints(parcel.map((p) => p.clone().applyQuaternion(inverse)));
  box.getSize(extent);
  box.getCenter(ctrl.target).applyQuaternion(cam.quaternion);
  ctrl.target.addScaledVector(direction, (5 - ctrl.target.y) / direction.y);
  cam.position.add(ctrl.target);
  cam.zoom = 1;
  updating = true;
  ctrl.update();
  updating = false;
  preset.copy(cam.quaternion);
  pressed("home", !top);
  pressed("top", top);
  fit();
}
function resize() {
  if (!ctrl.enabled) return;
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.setSize(innerWidth, innerHeight);
  for (const { tag } of labels) tag.hidden = false;
  blocks = overlay.map((n) => n.getBoundingClientRect());
  legendWidth = legend.clientWidth;
  for (const label of labels) {
    label.width = label.tag.offsetWidth;
    label.height = label.tag.offsetHeight;
  }
  if (manual) fit();
  else home(topView);
}

// Repaint at print resolution only on request. Keep the exact camera and
// visible labels and omit the browser controls. Restore the smaller WebGL
// drawing buffer before encoding, keeping a single live WebGL context.
function picture() {
  const photo = document.createElement("canvas");
  const ratio =
    Math.min(matchMedia("(pointer:coarse)").matches ? 2560 : 3200, r.capabilities.maxTextureSize) /
    Math.max(innerWidth, innerHeight);
  photo.width = Math.floor(innerWidth * ratio);
  photo.height = Math.floor(innerHeight * ratio);
  const p = photo.getContext("2d")!;
  const dpr = r.getPixelRatio();
  try {
    r.setDrawingBufferSize(innerWidth, innerHeight, ratio);
    r.render(scene, cam);
    p.drawImage(canvas, 0, 0);
  } finally {
    r.setDrawingBufferSize(innerWidth, innerHeight, dpr);
    draw();
  }
  p.scale(ratio, ratio);
  p.textBaseline = "middle";
  p.textAlign = "center";
  for (const { tag } of labels) {
    if (tag.hidden) continue;
    const { x, y, width: w, height: h } = tag.getBoundingClientRect();
    p.fillStyle = "#41574b";
    p.fillRect(x + w / 2, y + h, 1, 9);
    p.fillStyle = "#fffef8ec";
    p.beginPath();
    p.roundRect(x, y, w, h, 4);
    p.fill();
    p.strokeStyle = "#0001";
    p.stroke();
    p.fillStyle = "#233835";
    p.font = "500 " + getComputedStyle(tag).fontSize + " system-ui";
    p.fillText(tag.textContent!, x + w / 2, y + h / 2);
  }
  p.shadowColor = "#fffef7";
  p.shadowBlur = 6 * ratio;
  p.fillStyle = "#233835";
  const holder = legend.querySelector("svg")!.getBoundingClientRect();
  p.save();
  p.translate(holder.x + holder.width / 2, holder.y + holder.height / 2);
  p.scale(holder.width / 60, holder.height / 60);
  p.font = "600 11px system-ui";
  p.fillText("北", 23 * Math.sin(north), -23 * Math.cos(north));
  p.rotate(north);
  for (const path of legend.querySelectorAll("path")) {
    p.fillStyle = path.getAttribute("fill")!;
    p.fill(new Path2D(path.getAttribute("d")!));
  }
  p.restore();
  const scale = el("scale");
  const line = scale.getBoundingClientRect();
  p.font = "500 " + getComputedStyle(scale).fontSize + " system-ui";
  p.fillText(scale.textContent!, line.left + bar / 2, line.top + 8);
  p.fillRect(line.left, line.bottom - 1, bar, 1);
  for (const x of [line.left, line.left + bar - 1]) p.fillRect(x, line.bottom - 6, 1, 6);
  p.textAlign = "left";
  const title = header.querySelector("h1")!;
  const { left, top, height } = title.getBoundingClientRect();
  p.font = "700 " + getComputedStyle(title).fontSize + ' "Songti SC", "STSong", serif';
  p.fillText(title.textContent!, left, top + height / 2);
  p.fillStyle = "#945333";
  p.font = "600 11px system-ui";
  p.fillText("书香路校区  /  SCULTA 白模", left, top + height + 10);
  p.fillStyle = "#435552";
  p.font = "500 11px system-ui";
  p.fillText("建筑高度为估算", left, innerHeight - 36);
  p.fillText("© OpenStreetMap contributors · ODbL", left, innerHeight - 20);
  return photo;
}
save.onclick = async () => {
  save.disabled = true;
  const message = el("message");
  message.textContent = "";
  try {
    const name =
      "长沙市明德中学-白模" + (el("top").classList.contains("on") ? "正俯视" : "鸟瞰") + ".png";
    const image = picture();
    const file = await new Promise<Blob | null>((done) => image.toBlob(done, "image/png"));
    if (!file) throw Error("PNG");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  } catch {
    message.textContent = "图片保存失败，请重试";
    setTimeout(() => (message.textContent = ""), 3500);
  } finally {
    save.disabled = false;
  }
};
pressed("labels", show);
el("labels").onclick = () => {
  show = !show;
  pressed("labels", show);
  annotate();
};
el("home").onclick = () => home(false);
el("top").onclick = () => home(true);
canvas.ondblclick = () => home(topView);
window.addEventListener("keydown", (e) => {
  if (!ctrl.enabled || e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
  const dx = Number(e.key === "ArrowLeft") - Number(e.key === "ArrowRight");
  const dy = Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown");
  if (dx || dy) {
    if (e.shiftKey) ctrl.pan(dx * 24, dy * 24);
    else if (dx) ctrl.rotateLeft((dx * Math.PI) / 18);
    else ctrl.rotateUp((dy * Math.PI) / 36);
  } else if (["Home", "0", "1"].includes(e.key)) home(false);
  else if (e.key === "2") home(true);
  else if (e.key.toLowerCase() === "l" && !e.repeat) el("labels").click();
  else if (e.key === "+" || e.key === "=") ctrl.dollyOut(1.2);
  else if (e.key === "-") ctrl.dollyIn(1.2);
  else return;
  e.preventDefault();
});
ctrl.addEventListener("change", () => {
  if (updating || !ctrl.enabled) return;
  manual = true;
  const aligned = cam.quaternion.angleTo(preset) < 0.0001;
  pressed("home", aligned && !topView);
  pressed("top", aligned && topView);
  draw();
});
addEventListener("resize", resize);
canvas.addEventListener("webglcontextrestored", () => {
  r.shadowMap.autoUpdate = false;
  r.shadowMap.needsUpdate = true;
  resize();
});
loadMassing(scene)
  .then((outline) => {
    for (let i = 0; i < outline.count; i++)
      parcel.push(new T.Vector3().fromBufferAttribute(outline, i));
    r.shadowMap.needsUpdate = true;
    ctrl.enabled = true;
    resize();
    document.querySelectorAll("button").forEach((button) => (button.disabled = false));
    el("status").remove();
  })
  .catch((error) => {
    console.error(error);
    el("status").textContent = "模型未能载入，请刷新重试";
  });
