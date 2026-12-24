import { focus, match, places, place, near, jsonAsset, type Place } from "./places";
export const ui = document.querySelector<HTMLElement>("#ui")!;
export const icons = {
  map: "M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3zM9 2v17m6-14v17",
  pin: "M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
  compass: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5z",
  search: "M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M15.3 15.3L22 22",
  layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  share:
    "M16 7l-8 4m0 2 8 4M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  question:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9.1 9a3 3 0 1 1 4.6 2.6C12.3 12.4 12 13 12 14m0 3h.01",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5",
  eye: "M2 12q10-16 20 0Q12 28 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  walk: "M14 4a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 1 1 14 4M6 13l1.4-3.6L12 7l3 4 3 1M12 7l-1.7 7 4.3 2.6L16 22M9.5 17l-3.6 5",
  bike: "M9 16a3.6 3.6 0 1 1-7.2 0A3.6 3.6 0 1 1 9 16M22 16a3.6 3.6 0 1 1-7.2 0A3.6 3.6 0 1 1 22 16M5.5 16l3.7-7H16l-4.5 7h-6M7.5 6l4 10M6 6h4m4-2h2l2.5 12",
  car: "M3 16v-4l2-2 2-5h10l2 5 2 2v5H3zM5 10h14M6 14h2m8 0h2M3 8l2 2m16-2-2 2M5 17v3m14-3v3",
  fly: "M3 16l7-6 1-6q1-3 2 0l1 6 7 6v2l-7-3-1 4 2 2H9l2-2-1-4-7 3z",
  home: "M3 11l9-8 9 8m-16 0v10h5v-7h4v7h5V11",
  north: "M12 3l7 18-7-4-7 4z",
  close: "M5 5l14 14M5 19L19 5",
  back: "M21 12H3m8-8-8 8 8 8",
  right: "M9 5l7 7-7 7",
  sound: "M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14",
  silent: "M3 9h4l5-4v14l-5-4H3zM16 10l5 5m-5 0 5-5",
  center: "M8 4H4v4M16 4h4v4M4 16v4h4m8 0h4v-4M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  pause: "M8 5v14M16 5v14",
  arrow: "M12 21V3m-7 7 7-7 7 7",
  down: "M12 3v18m-7-7 7 7 7-7",
  check: "M4 12l5 5L20 6",
  more: "M5 12h.05M12 12h.05M19 12h.05",
  guide: "M3 20l7-17 11 7-18 10zm0 0 9-9",
  person: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
  flag: "M5 22V4c6-5 8 4 15-1v11c-7 5-9-4-15 1",
  cube: "M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10",
};
export type Icon = keyof typeof icons;
export function svg(icon: Icon) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
    (icon === "more" ? 3.5 : 1.8) +
    '" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    icons[icon] +
    '"/></svg>'
  );
}
export function el<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  cls = "",
  text = "",
) {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}
export const box = (p: HTMLElement, c: string, t = "") => el(p, "div", c, t);
export function button(
  p: HTMLElement,
  name: string,
  cb: () => void,
  icon?: Icon,
  cls = "",
  hide = false,
) {
  const b = el(p, "button", cls + (hide ? " circular" : ""));
  b.type = "button";
  b.title = name;
  b.setAttribute("aria-label", name);
  if (icon) b.innerHTML = svg(icon);
  if (!hide) el(b, "span", "", name);
  b.onclick = (e) => {
    // Pointer clicks should not capture the next keyboard action (Space).
    // Leave the normal focus ring and activation semantics for keyboard users.
    if (e.detail > 0 && document.activeElement === b) b.blur();
    cb();
  };
  return b;
}
export const tool = (p: HTMLElement, name: string, icon: Icon, cb: () => void) =>
  button(p, name, cb, icon, "glass", true);
export function toggle(b: HTMLButtonElement, v: boolean) {
  b.setAttribute("aria-pressed", String(v));
}
export function link(p: HTMLElement, text: string, url: string, cls = "") {
  const a = el(p, "a", cls, text);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}
export function credit(p: HTMLElement) {
  const row = box(p, "credit");
  link(row, "© OpenStreetMap", "https://www.openstreetmap.org/copyright");
  el(row, "span", "", " · ");
  button(row, "模型与许可", credits);
}
let notice = 0;
export function toast(msg: string, ms = 2450) {
  const t = document.getElementById("notice")!;
  t.hidden = false;
  t.textContent = msg;
  clearTimeout(notice);
  notice = window.setTimeout(() => {
    t.hidden = true;
  }, ms);
}
export const isDialog = () => !!document.querySelector("dialog[open]");
export function close() {
  document.querySelector<HTMLDialogElement>("dialog[open]")?.close();
}
export function modal(title: string, cls = "") {
  close();
  if (document.pointerLockElement) document.exitPointerLock();
  window.dispatchEvent(new Event("sjtu:release"));
  const d = el(document.body, "dialog", "sheet " + cls);
  d.setAttribute("aria-label", title);
  const bar = box(d, "sheet-head");
  el(bar, "h2", "", title);
  button(bar, "关闭", close, "close", "subtle", true);
  const body = box(d, "sheet-body");
  d.addEventListener("close", () => {
    d.remove();
    window.dispatchEvent(new Event("sjtu:resume"));
  });
  d.onclick = (e) => {
    if (e.target === d) {
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        close();
    }
  };
  d.showModal();
  function fit() {
    if (!visualViewport) return;
    d.style.setProperty("--avail", visualViewport.height + "px");
    d.style.setProperty("--top", visualViewport.offsetTop + "px");
  }
  fit();
  visualViewport?.addEventListener("resize", fit);
  visualViewport?.addEventListener("scroll", fit);
  d.addEventListener("close", () => {
    visualViewport?.removeEventListener("resize", fit);
    visualViewport?.removeEventListener("scroll", fit);
  });
  return body;
}
export async function share(url = location.href) {
  try {
    await navigator.clipboard.writeText(url);
    toast("链接已复制");
  } catch {
    const body = modal("分享这个视角");
    const input = el(body, "input", "search");
    input.readOnly = true;
    input.value = url;
    input.select();
  }
}
export function credits() {
  const b = modal("关于数字交大", "about");
  const upstream = "https://github.com/xiaoxiaowilliamwang/SJTU-Minhang";
  el(
    b,
    "p",
    "",
    "独立制作的上海交通大学闵行校区漫游，非校方产品。建筑外观、道路和通行条件来自数字模型，不能作为现实导航依据。",
  );
  link(b, "SJTU-Minhang by xiaoxiaowilliamwang & contributors", upstream);
  el(
    b,
    "p",
    "",
    "基于 v11.0.0 的 Minhang.blend 与网页模拟器。对几何与材质做了分区、量化和实时渲染适配，增加分级加载、导航与角色交互。",
  );
  link(b, "原创模型 CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/");
  el(
    b,
    "p",
    "",
    "地图 © OpenStreetMap contributors。数据库及其坐标、路网与分区衍生数据使用 ODbL 1.0。",
  );
  link(b, "OpenStreetMap 版权说明", "https://www.openstreetmap.org/copyright");
  link(b, "ODbL 1.0", "https://opendatacommons.org/licenses/odbl/1-0/");
  link(
    b,
    "下载地理数据与转换程序",
    "https://github.com/leikunx/world/tree/main/services/world-sjtu",
  );
  el(b, "p", "", "六个食堂题字改绘自 Jucember 的 SJTU 2cafeteria.JPG，保留透视校正、简化和修笔。");
  link(b, "原始照片", "https://commons.wikimedia.org/wiki/File:SJTU_2cafeteria.JPG");
  link(b, "题字 CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/");
  link(b, "资料与权利说明", upstream + "/blob/main/NOTICE.md");
  el(b, "p", "", "原项目程序与着色器");
  el(b, "pre", "", license);
  el(b, "p", "", "Three.js、Vite 与 fzstd");
  el(b, "pre", "", SJTU_LICENSES);
}
declare const SJTU_LICENSES: string;
import license from "../../not-code/resources/LICENSE?raw";

let guides: Promise<[string, string[], number | null, string | null][]> | undefined;
export async function guide(p: Place) {
  try {
    guides ??= jsonAsset("guides.bin");
    return (await guides)[p.id - 1];
  } catch {
    guides = undefined;
  }
}
export async function describe(root: HTMLElement, p: Place) {
  const b = box(root, "description");
  const item = await guide(p);
  if (!b.isConnected) return;
  if (item?.[0]) el(b, "p", "", item[0]);
  el(
    b,
    "div",
    "meta",
    "模型 #" +
      String(p.id).padStart(3, "0") +
      " · 高约 " +
      p.height.toFixed(1) +
      " m" +
      (item?.[2] ? " · " + item[2] + " 层" : ""),
  );
  if (/^[wnr]\d+$/.test(p.source)) {
    const kind = { w: "way", n: "node", r: "relation" }[p.source[0]];
    link(b, p.source, "https://www.openstreetmap.org/" + kind + "/" + p.source.slice(1));
  }
  link(b, "资料来源", "https://github.com/xiaoxiaowilliamwang/SJTU-Minhang/blob/main/SOURCES.md");
}
export function directory(select: (p: Place) => void, origin?: { x: number; y: number }) {
  const b = modal("校园地点", "directory");
  const input = el(b, "input", "search");
  input.type = "search";
  input.placeholder = "搜索地点、别名或编号，如「三餐」";
  input.setAttribute("aria-label", "搜索地点");
  const filters = box(b, "filters");
  const list = box(b, "results");
  let group = "";
  const items: HTMLButtonElement[] = [];
  const all = ["常去", "全部", ...new Set(places.map((x) => x.group))];
  if (origin) all.splice(1, 0, "附近");
  for (const name of all)
    items.push(
      button(filters, name, () => {
        group = name;
        input.value = "";
        repaint();
      }),
    );
  function get(p: Place) {
    close();
    select(p);
  }
  let first: Place | undefined;
  function repaint() {
    const q = input.value.trim().toLowerCase();
    group = group || "常去";
    items.forEach((v, i) => toggle(v, all[i] === group));
    let rows =
      group === "常去"
        ? focus.map(place)
        : group === "附近" && origin
          ? [...places].sort((a, b) => near(origin, a.door) - near(origin, b.door)).slice(0, 35)
          : places.filter((p) => group === "全部" || p.group === group);
    if (q) {
      const exact = match(q);
      rows = rows.filter((p) => p.terms.includes(q));
      if (exact && rows.includes(exact)) rows = [exact, ...rows.filter((p) => p !== exact)];
    }
    first = rows[0];
    list.replaceChildren();
    if (!first) el(list, "p", "empty", "没有找到地点，试试另一个名称或分类。");
    for (const p of rows) {
      const row = button(list, p.name, () => get(p), "pin", "result");
      el(row, "small", "", origin ? distance(near(p.door, origin)) : p.group);
      row.dataset.place = p.key;
    }
    list.scrollTop = 0;
  }
  input.oninput = () => {
    group = "全部";
    repaint();
  };
  input.onkeydown = (e) => {
    if (!e.isComposing && e.key === "Enter" && first) {
      e.preventDefault();
      get(first);
    }
  };
  repaint();
  if (!matchMedia("(pointer:coarse)").matches) input.focus();
}
export function distance(m: number) {
  return m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m";
}
export function photograph(render: () => void, canvas: HTMLCanvasElement, title: string) {
  render();
  canvas.toBlob((b) => {
    if (!b) {
      toast("当前浏览器无法保存，请使用截屏");
      return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(b);
    link.download = title + ".png";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
}
