import * as T from "three";
import { crownStops } from "./crown-walk";
import { crownLean } from "./sports-canopy";

// Draw in the fitted camera's full image, without baking a set of 2D
// annotations into the client. Dense belts cannot support point labels.
export function markCrowns(
  container: HTMLElement,
  camera: T.PerspectiveCamera,
  toggle: HTMLButtonElement,
  walk: HTMLAnchorElement,
) {
  const svg = "http://www.w3.org/2000/svg";
  const layer = document.createElementNS(svg, "svg");
  layer.setAttribute("viewBox", "0 0 800 533");
  layer.setAttribute("aria-hidden", "true");
  layer.classList.add("crown-layer");
  const position = new T.Vector3();
  const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  camera.updateMatrixWorld();
  const original = walk.href;
  const selector = document.createElement("select");
  selector.setAttribute("aria-label", "选择树冠");
  selector.add(new Option("在图上点树冠，或从列表选择", ""));
  const picker = document.createElement("div");
  picker.className = "crown-picker";
  const message = document.createElement("output");
  message.setAttribute("aria-live", "polite");
  picker.append(selector, message);
  const resetText = walk.firstChild!.textContent;
  const rings: SVGCircleElement[] = [];
  const focus = () => {
    const ring = rings[selector.selectedIndex - 1];
    const area = container.parentElement!;
    if (!ring || !area.classList.contains("large")) return false;
    const r = ring.getBoundingClientRect();
    const frame = area.getBoundingClientRect();
    area.scrollBy(
      (r.left + r.right - frame.left - frame.right) / 2,
      (r.top + r.bottom - frame.top - frame.bottom) / 2,
    );
    return true;
  };
  const select = (index: number) => {
    const pick = crownStops[index];
    selector.selectedIndex = pick ? index + 1 : 0;
    rings.forEach((e, i) => e.classList.toggle("picked", i === index));
    const url = new URL(location.href);
    if (pick) url.searchParams.set("tree", pick.id.slice(5));
    else url.searchParams.delete("tree");
    if (url.href !== location.href) history.replaceState(history.state, "", url);
    focus();
    walk.href = pick ? original + "&spot=" + pick.id : original;
    walk.firstChild!.textContent = pick ? "走到树前 " : resetText;
    message.textContent = pick ? "树位按影像推算，树高和品种待核。" : "放大后可逐棵查看。";
  };
  selector.onchange = () => select(selector.selectedIndex - 1);
  for (const [index, { t, id, name }] of crownStops.entries()) {
    selector.add(new Option(name, id));
    const [dx, dz] = crownLean(t.plot, t.number);
    position.set(t.x + dx, t.y + 0.655 * t.h, t.z + dz);
    const p = position.clone().project(camera);
    const q = position.addScaledVector(right, t.r).project(camera);
    const ring = document.createElementNS(svg, "circle");
    ring.setAttribute("cx", String(400 * (1 + p.x)));
    ring.setAttribute("cy", String(266.5 * (1 - p.y)));
    ring.setAttribute("r", String(Math.abs(q.x - p.x) * 400 + 0.65));
    const title = document.createElementNS(svg, "title");
    title.textContent = name;
    ring.append(title);
    ring.dataset.tree = id;
    ring.onclick = () => select(index);
    layer.append(ring);
    rings.push(ring);
  }
  const count = layer.childElementCount;
  toggle.textContent = "标出 " + count + " 个树冠";
  toggle.setAttribute("aria-pressed", "false");
  function show(active: boolean, index = -1) {
    if (!active) {
      layer.remove();
      picker.remove();
    } else {
      container.append(layer);
      toggle.closest(".toolbar")!.after(picker);
    }
    select(index);
    toggle.setAttribute("aria-pressed", String(active));
    toggle.textContent = active ? "隐藏树冠标注" : "标出 " + count + " 个树冠";
  }
  toggle.onclick = () => show(toggle.getAttribute("aria-pressed") !== "true");
  // A shared link can only refer to a crown in this particular edition.
  const requested = new URL(location.href).searchParams.get("tree");
  const index = crownStops.findIndex((s) => s.id === "tree-" + requested);
  if (index >= 0) show(true, index);
  return focus;
}
