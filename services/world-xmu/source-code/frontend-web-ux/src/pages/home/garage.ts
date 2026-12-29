import type * as T from "three";
import { carEditions, type CarModel } from "../../../../backend-service/save";
import { cars } from "./cars";
import { designFor } from "./garage-design";
import { turntable } from "./garage-stage";
import "./garage.css";

const models: readonly CarModel[] = ["gt3", "electric", ...carEditions];
const filters = ["全部", "双门", "超跑", "敞篷", "豪华"];
const category = (model: CarModel) =>
  model === "gt3" || model === "electric" ? 0 : Math.floor(carEditions.indexOf(model) / 6) + 1;

function badge(id: CarModel) {
  const d = cars[id];
  const extra = id === "gt3" || id === "electric" ? undefined : designFor(id);
  const w = d.length * 18,
    roof = 29 - d.height * 17,
    x = (100 - w) * 0.5;
  const pos = (t: number) => x + w * t;
  const front = pos(extra?.front ?? 0.206),
    rear = pos(extra?.rear ?? 0.799);
  const a = pos(extra?.screen ?? 0.323),
    b = pos(extra?.header ?? 0.48);
  const c = pos(extra?.pillar ?? 0.668),
    e = pos(extra?.back ?? 0.882);
  const sill = 29 - (extra?.waist ?? 0.81) * 17;
  const back = 29 - (extra?.stern ?? 0.829) * 17;
  const top = extra?.open
    ? `L${b} ${roof} L${b + 1.5} ${sill} L${c - 6} ${sill} Q${c - 5} ${roof + 1} ${c} ${sill - 4} L${e} ${back}`
    : `Q${b - 2} ${roof} ${b + 2} ${roof} L${c - 2} ${roof} Q${c + 1} ${roof} ${e} ${back}`;
  const glass = extra?.open
    ? ""
    : `<path d="M${a + 3} ${sill - 0.6} L${b + 1} ${roof + 1.6} H${c - 1} L${e - 5} ${back - 0.6} Z" fill="#173049"/>`;
  return `<svg viewBox="0 0 100 32" aria-hidden="true">
    <ellipse cx="50" cy="29" rx="${w * 0.48}" ry="1.6" fill="#001825" opacity=".25"/>
    <path d="M${x} 26 L${x + 1} ${29 - (extra?.nose ?? 0.61) * 17} Q${front} ${sill} ${a} ${sill} ${top} L${pos(1)} ${back + 0.5} V26 Z" fill="${d.color}" stroke="#d9eafa" stroke-width=".53"/>
    ${glass}
    <path d="M${front + 7} 23 L${rear - 8} 21" stroke="#f9fbfe" stroke-width=".8" opacity=".6"/>
    ${[front, rear].map((cx) => `<circle cx="${cx}" cy="24" r="6.3" fill="#0e202d" stroke="#ccdae4" stroke-width=".65"/><circle cx="${cx}" cy="24" r="3" fill="#b1c5cf"/>`).join("")}
  </svg>`;
}

export function browse(
  panel: HTMLDialogElement,
  current: CarModel,
  prepare: (id: CarModel) => Promise<T.Group>,
  renderer: T.WebGLRenderer,
): Promise<CarModel | undefined> {
  panel.innerHTML = `
    <header><h2>车库</h2><span>当前 · ${cars[current].label}</span>
      <button class="dismiss" aria-label="关闭车库">×</button>
    </header>
    <div class="gallery">
      <section class="showroom">
        <div class="stage">
          <canvas aria-label="拖动车辆可旋转预览"></canvas>
          <output role="status"></output>
          <button class="retry" hidden>重新加载</button>
          <div class="angles"><button>车头</button><button>侧面</button><button>车尾</button></div>
        </div>
        <div class="identity"><h3></h3><span></span><small></small></div>
      </section>
      <section class="rack">
        <div class="filters" aria-label="车型类别">${filters.map((f) => `<button>${f}</button>`).join("")}</div>
        <div class="inventory" aria-label="可选车型">${models
          .map(
            (id) =>
              `<button data-car="${id}">${badge(id)}<span>${cars[id].label}</span>${current === id ? '<i aria-label="当前车">✓</i>' : ""}</button>`,
          )
          .join("")}</div>
      </section>
    </div>
    <footer><button class="cancel">取消</button><span></span><button class="take" disabled>换上这辆</button></footer>`;
  const canvas = panel.querySelector("canvas")!;
  const stage = turntable(renderer, canvas);
  const hint = panel.querySelector("output")!;
  const take = panel.querySelector<HTMLButtonElement>(".take")!;
  const retry = panel.querySelector<HTMLButtonElement>(".retry")!;
  const inventory = panel.querySelector<HTMLElement>(".inventory")!;
  const options = [...panel.querySelectorAll<HTMLButtonElement>("[data-car]")];
  const tabs = panel.querySelectorAll<HTMLButtonElement>(".filters button");
  let selection = current,
    request = 0;
  let confirmed: CarModel | undefined;
  const reveal = () => {
    if (panel.open) options[models.indexOf(selection)]!.scrollIntoView({ block: "nearest" });
  };
  // The rack changes height and card layout when a phone rotates. Only
  // follow the selection on a resize, never while the user scrolls.
  const rackSize = new ResizeObserver(reveal);
  rackSize.observe(inventory);
  function filter(group: number) {
    tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(i === group)));
    options.forEach((o, i) => (o.hidden = !!group && category(models[i]!) !== group));
    inventory.scrollTop = 0;
    const count = options.filter((o) => !o.hidden).length;
    panel.querySelector("footer span")!.textContent = count + " 款";
    // The preview and confirmation must belong to the visible category.
    // Starting a new inspection also invalidates an older slow download.
    if (options[models.indexOf(selection)]!.hidden) {
      const first = options.findIndex((o) => !o.hidden);
      void inspect(models[first]!);
    }
    reveal();
  }
  async function inspect(id: CarModel) {
    const token = ++request,
      spec = cars[id];
    selection = id;
    options.forEach((o) => o.setAttribute("aria-pressed", String(o.dataset.car === id)));
    panel.querySelector("h3")!.textContent = spec.label;
    panel.querySelector(".identity span")!.textContent =
      id === "gt3"
        ? "经典款 · 固定尾翼"
        : id === "electric"
          ? "经典款 · 电动双门"
          : designFor(id).description;
    panel.querySelector(".identity small")!.textContent =
      [spec.length, spec.width, spec.height].map((x) => x.toFixed(2)).join(" × ") + " 米";
    take.disabled = true;
    take.textContent = current === id ? "当前车辆" : "换上这辆";
    retry.hidden = true;
    canvas.style.visibility = "hidden";
    hint.textContent = "正在加载车辆…";
    hint.hidden = false;
    try {
      const car = await prepare(id);
      if (token !== request || !panel.open) return;
      stage.show(car);
      canvas.style.visibility = "visible";
      hint.hidden = true;
      take.disabled = current === id;
    } catch {
      if (token !== request || !panel.open) return;
      hint.textContent = "加载失败，已保留原车";
      retry.hidden = false;
    }
  }
  tabs.forEach((b, i) => (b.onclick = () => filter(i)));
  panel.querySelectorAll<HTMLButtonElement>(".angles button").forEach((b, i) => {
    b.onclick = () => stage.face([0.38, Math.PI / 2, Math.PI - 0.43][i]!);
  });
  options.forEach((o, i) => {
    o.onclick = () => void inspect(models[i]!);
    o.onkeydown = (e) => {
      const visible = options.filter((o) => !o.hidden);
      const step = (
        { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 } as Record<string, number>
      )[e.key];
      const dest =
        e.key === "Home"
          ? visible[0]
          : e.key === "End"
            ? visible.at(-1)
            : step
              ? visible[visible.indexOf(o) + step]
              : undefined;
      if (!dest) return;
      e.preventDefault();
      dest.focus();
      dest.click();
    };
  });
  retry.onclick = () => void inspect(selection);
  take.onclick = () => {
    if (take.disabled) return;
    confirmed = selection;
    panel.close();
  };
  panel
    .querySelectorAll<HTMLButtonElement>(".cancel,.dismiss")
    .forEach((b) => (b.onclick = () => panel.close()));
  filter(0);
  const chosen = options[models.indexOf(current)]!;
  chosen.focus({ preventScroll: true });
  void inspect(current);
  return new Promise((resolve) => {
    panel.onclose = () => {
      request++;
      rackSize.disconnect();
      stage.dispose();
      resolve(confirmed);
    };
  });
}
