// Orthographic viewer for the live sandbox. Borrow its GPU, materials,
// and kit geometries. The temporary instance buffers belong to this dialog.
import * as T from "three";
import type { FeatureRange } from "../kit";
import type { Landmark } from "./catalog";
import { elevationYaw } from "./elevation-list";
import { laterBend } from "../edition";
import { el } from "./shell";

const names = ["正面", "背面", "左侧", "右侧", "俯视"];
const forecourt = "东广场",
  arcade = "风雨长廊",
  sports = "田径场与怀求体育馆";
type Parcel = readonly [group: string, feature?: string];
// Whole wings are already batched separately. Shared batches record exact
// instance ranges, including low elements like the planter and the steps.
function buildings(l: Landmark): Parcel[] {
  const id = l.place.id;
  switch (id) {
    case "gate":
    case "book":
    case "academicians":
      return [[forecourt, id]];
    case "chuci":
      return [["屈子湖与太白桥", id]];
    case "clock":
      return [["乐诚堂北翼"], ["乐诚堂中翼"], ["乐诚堂南翼"], [forecourt, id], [arcade, id]];
    case "chengde":
      return [["成德楼北翼"], ["成德楼南翼"], [arcade, id]];
    case "international":
      // The 013 scene group retains its original name across campus editions.
      return [["国际部"]];
    case "middle-wing":
      return laterBend ? [[l.place.name], [forecourt, id]] : [[l.place.name]];
    case "arts":
      return [["弼时艺术馆西厅"], ["弼时艺术馆东厅"], [arcade, id]];
    case "gym":
    case "podium":
    case "track-annex":
      return [[sports, id]];
    case "south":
      return [["南门 · 灰瓦檐与四字校牌"], [arcade, id]];
    default:
      return [[l.place.name]];
  }
}

function isolate(source: T.Scene, landmark: Landmark) {
  const study = new T.Scene();
  study.background = new T.Color(0xf4f4ed);
  const sun = new T.DirectionalLight(0xfff5df, 1.86);
  const sky = new T.HemisphereLight(0xf2f7ff, 0xf3ebdb, 2.08);
  study.add(sky, sun);
  const mats = new T.Matrix4(),
    color = new T.Color();
  const copies: T.InstancedMesh[] = [];
  const bounds = new T.Box3();
  for (const [name, feature] of buildings(landmark)) {
    const group = source.getObjectByName(name);
    if (!group) throw Error("缺少模型组 · " + name);
    group.updateWorldMatrix(true, true);
    const before = copies.length;
    group.traverse((m) => {
      if (!(m instanceof T.InstancedMesh) || ["shadow", "water"].includes(m.material.name)) return;
      const subset: number[] = [];
      const ranges: FeatureRange[] = m.userData.ranges ?? [];
      if (feature) {
        for (const [key, start, end] of ranges)
          if (key === feature) for (let i = start; i < end; i++) subset.push(i);
      } else {
        for (let i = 0; i < m.count; i++)
          if (!ranges.some(([key, start, end]) => key === "approach" && i >= start && i < end))
            subset.push(i);
      }
      if (!subset.length) return;
      const part = new T.InstancedMesh(m.geometry, m.material, subset.length);
      subset.forEach((i, j) => {
        m.getMatrixAt(i, mats);
        part.setMatrixAt(j, mats.premultiply(m.matrixWorld));
        if (m.instanceColor) {
          m.getColorAt(i, color);
          part.setColorAt(j, color);
        }
      });
      part.computeBoundingBox();
      bounds.union(part.boundingBox!);
      study.add(part);
      copies.push(part);
    });
    if (copies.length === before) throw Error("缺少主体构件 · " + name);
  }
  if (bounds.isEmpty()) throw Error("未找到主体构件");
  const center = bounds.getCenter(new T.Vector3());
  return {
    study,
    sun,
    center,
    copies,
    dispose: () => {
      for (const node of copies) node.dispose();
      study.clear();
    },
  };
}

function render(
  renderer: T.WebGLRenderer,
  reference: ReturnType<typeof isolate>,
  screen: HTMLCanvasElement,
  front: number,
  index: number,
) {
  const { study, sun, center, copies } = reference;
  const h = screen.height,
    w = screen.width,
    aspect = w / h;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
  const side = [0, Math.PI, -Math.PI / 2, Math.PI / 2, 0][index]!;
  const theta = front + side;
  const forward = new T.Vector3(Math.sin(theta), 0, Math.cos(theta));
  if (index === 4) {
    camera.up.copy(forward).negate();
    forward.set(0, 1, 0);
  }
  camera.position.copy(center).addScaledVector(forward, 480);
  camera.lookAt(center);
  camera.updateMatrixWorld(true);
  const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  sun.position.copy(forward).multiplyScalar(3.8).addScaledVector(right, -3.1);
  sun.position.y += 5.2;
  // Fit the projected instances, not the campus-aligned overall box.
  // This matters on the rotated south gate and the curved art foyer.
  const frame = new T.Box3(),
    m = new T.Matrix4(),
    box = new T.Box3();
  for (const part of copies) {
    if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    for (let i = 0; i < part.count; i++) {
      part.getMatrixAt(i, m);
      frame.union(
        box.copy(part.geometry.boundingBox!).applyMatrix4(m.premultiply(camera.matrixWorldInverse)),
      );
    }
  }
  const cx = (frame.max.x + frame.min.x) / 2,
    cy = (frame.max.y + frame.min.y) / 2;
  const half = Math.max(frame.max.y - frame.min.y, (frame.max.x - frame.min.x) / aspect) * 0.558;
  camera.left = cx - half * aspect;
  camera.right = cx + half * aspect;
  camera.top = cy + half;
  camera.bottom = cy - half;
  camera.updateProjectionMatrix();
  const target = new T.WebGLRenderTarget(w, h, {
    colorSpace: T.SRGBColorSpace,
    samples: Math.min(renderer.capabilities.maxSamples, w >= 1600 ? 4 : 2),
  });
  const previous = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(target);
    renderer.render(study, camera);
    const raw = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, raw);
    const ctx = screen.getContext("2d")!;
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const offset = (h - y - 1) * w * 4;
      img.data.set(raw.subarray(offset, offset + w * 4), y * w * 4);
    }
    ctx.putImageData(img, 0, 0);
  } finally {
    renderer.setRenderTarget(previous);
    target.dispose();
  }
}

export function showViews(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  site: Landmark,
  compact: boolean,
  dialog: HTMLDialogElement,
  start: string | null,
) {
  const front = elevationYaw(site.place.id);
  if (front === undefined) throw Error("该地点没有正立面");
  const reference = isolate(scene, site);
  const sheet = el("study-body");
  const canvas = document.createElement("canvas");
  canvas.width = compact ? 1280 : 1920;
  canvas.height = compact ? 720 : 1080;
  const panel = document.createElement("div");
  panel.className = "study-paper";
  panel.append(canvas);
  const tabs = document.createElement("div");
  tabs.className = "study-tabs";
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", "观察方向");
  const info = document.createElement("p");
  info.textContent = "游戏模型正交投影，尺寸为估算。面向正面区分左右，俯视图下方为正面。";
  const controls = document.createElement("div");
  controls.className = "study-tools";
  const zoom = document.createElement("button");
  zoom.textContent = "放大";
  const save = document.createElement("button");
  save.textContent = "保存此图";
  const buttons = names.map((n) => {
    const option = document.createElement("button");
    option.textContent = n;
    tabs.append(option);
    return option;
  });
  let active = -1;
  const scale = (on: boolean) => {
    panel.classList.toggle("actual", on);
    zoom.textContent = on ? "适应窗口" : "放大";
    panel.scrollLeft = (panel.scrollWidth - panel.clientWidth) / 2;
    panel.scrollTop = (panel.scrollHeight - panel.clientHeight) / 2;
  };
  canvas.onclick = zoom.onclick = () => scale(!panel.classList.contains("actual"));
  function draw(i: number) {
    if (i === active) return;
    render(renderer, reference, canvas, front!, i);
    active = i;
    canvas.dataset.view = String(i + 1);
    canvas.setAttribute("aria-label", site.place.name + " · " + names[i]);
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    scale(false);
  }
  buttons.forEach((b, i) => (b.onclick = () => draw(i)));
  dialog.onkeydown = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    draw((active + (e.key === "ArrowLeft" ? 4 : 1)) % 5);
    buttons[active]!.focus();
  };
  save.onclick = () => {
    const name = site.place.name + "-" + names[active] + ".png";
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    });
  };
  controls.append(info, zoom, save);
  sheet.replaceChildren(tabs, panel, controls);
  try {
    draw(Math.max(0, ["front", "back", "left", "right", "top"].indexOf(start ?? "")));
  } catch (error) {
    reference.dispose();
    throw error;
  }
  return () => {
    dialog.onkeydown = null;
    canvas.width = canvas.height = 1;
    reference.dispose();
    sheet.replaceChildren();
  };
}
