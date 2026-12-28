import { isChengdeReserveSearch } from "../chengde-floors";
import { catalog, gates, districtPlaces, search, type Landmark } from "./catalog";
import { el, icon } from "./shell";

export function directory(
  current: () => Landmark | undefined,
  choose: (item: Landmark, query: string) => void,
  district: () => boolean,
) {
  const box = el<HTMLDialogElement>("directory");
  const area = el<HTMLSelectElement>("area"),
    category = el<HTMLSelectElement>("category"),
    field = el<HTMLInputElement>("search");
  const results = el("results"),
    entries = el("scenes");
  let onlyGates = false,
    outside = false;
  function render() {
    const list = search(
      onlyGates ? gates : outside ? districtPlaces : catalog,
      field.value,
      area.value,
      category.value,
    );
    const group = !outside && list.some((l) => l.place.id === "dorm");
    const reserveSearch = isChengdeReserveSearch(field.value);
    const details = list.filter((l) => l.detail).length;
    const remaining = list.length - Number(group) - details;
    results.textContent = [
      remaining || !list.length ? remaining + " 处" + (onlyGates ? "校门" : "地点") : "",
      group ? "1 组宿舍楼" : "",
      details ? details + " 处近景" : "",
      !group && !details ? "可选择地点查看详情" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const reset = document.createElement("button");
    reset.textContent = "清空筛选";
    reset.hidden = !field.value && !area.value && !category.value;
    reset.onclick = () => {
      clear();
      field.focus();
    };
    results.append(reset);
    entries.replaceChildren();
    entries.scrollTop = 0;
    if (!list.length) {
      const hint = document.createElement("p");
      hint.textContent = "没有找到匹配的地点。试试简称或清空筛选。";
      entries.append(hint);
    }
    for (const l of list) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.id = l.place.id;
      const number = l.no ? String(l.no).padStart(3, "0") + " · " : "";
      let detail =
        outside && l.category === "道路"
          ? "选择街道落地点"
          : onlyGates
            ? l.category
            : l.keywords.split(" ")[0];
      if (reserveSearch && l.place.id === "chengde") detail = "考室公告 · 六楼位置待核";
      button.innerHTML = `<div><b>${l.place.name}</b><small>${number}${l.area} · ${detail}${l.place.sheet ? " · 有三视图" : ""}</small></div><span>${onlyGates ? l.keywords.split(" ")[0] : l.category}</span>${icon("arrow")}`;
      if (l === current()) button.setAttribute("aria-current", "true");
      button.onclick = () => {
        box.close();
        choose(l, field.value);
      };
      entries.append(button);
    }
  }
  function clear() {
    field.value = area.value = category.value = "";
    render();
  }
  // Mobile Safari centers a short filtered list behind the keyboard. Fit
  // the dialog into the *visible* viewport as the address bar moves too.
  function fitKeyboard() {
    const vp = window.visualViewport;
    if (!box.open || !vp) return;
    const raised = innerHeight - vp.height > 115;
    box.classList.toggle("typing", raised);
    box.style.setProperty("--visible-top", vp.offsetTop + 8 + "px");
    box.style.setProperty("--visible-height", Math.floor(vp.height - 16) + "px");
  }
  window.visualViewport?.addEventListener("resize", fitKeyboard);
  window.visualViewport?.addEventListener("scroll", fitKeyboard);
  function open(gate: boolean) {
    onlyGates = gate;
    outside = !gate && district();
    el("directoryTitle").textContent = gate ? "校门索引" : outside ? "周边地点" : "地点索引";
    category.hidden = area.hidden = gate || outside;
    box.classList.toggle("gates", gate || outside);
    field.placeholder = gate
      ? "搜索校门或别名"
      : outside
        ? "搜索道路、小区、楼号或超市"
        : "搜索地点、编号、别名或区域";
    clear();
    box.showModal();
    fitKeyboard();
    if (!matchMedia("(pointer: coarse)").matches) field.focus();
  }
  field.oninput = area.onchange = category.onchange = render;
  field.onkeydown = (e) => {
    if (e.isComposing) return;
    const first = entries.querySelector("button");
    if (e.key === "Enter" && first) {
      e.preventDefault();
      first.click();
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      first?.focus();
    }
  };
  el("browse").onclick = () => open(false);
  el("gateBrowse").onclick = () => open(true);
}

export function drawings() {
  const dialog = el<HTMLDialogElement>("projection");
  const frame = el("paper"),
    download = el<HTMLAnchorElement>("save-sheet");
  let revision = 0,
    current: Landmark | undefined;
  let source = true;
  async function load(l: Landmark, model: boolean) {
    const id = l.place.sheet;
    if (!id) return;
    const ticket = ++revision;
    current = l;
    source = model;
    frame.classList.remove("zoom");
    frame.textContent = "正在载入三视图…";
    download.hidden = true;
    el("drawingTitle").textContent = l.place.name + " · 三视图";
    el("sculta").setAttribute("aria-pressed", String(model));
    el("seedream").setAttribute("aria-pressed", String(!model));
    el("caption").textContent = model
      ? "Sculta 几何投影 · 尺寸为模型估算，点图可放大。"
      : "即梦 Seedream 5.5 生成的设计参考，立面细节有推定。";
    if (!dialog.open) dialog.showModal();
    try {
      const { drawing, inspectSheet } = await import("../album");
      if (ticket !== revision) return;
      const url = await drawing((model ? "ortho-" : "") + id);
      if (ticket !== revision) return;
      const image = new Image();
      image.alt = l.place.name + (model ? " Sculta 正交三视图" : " 即梦参考图");
      image.src = url;
      await image.decode();
      if (ticket !== revision) return;
      frame.replaceChildren(image);
      inspectSheet(frame, image, id, model);
      download.href = url;
      download.download = l.place.name + "-" + (model ? "Sculta" : "Seedream-5.5") + ".webp";
      download.hidden = false;
    } catch {
      if (ticket !== revision) return;
      const again = document.createElement("button");
      again.textContent = "未能读取图稿，点击重试";
      again.onclick = () => void load(l, model);
      frame.replaceChildren(again);
    }
  }
  el("sculta").onclick = () => {
    if (current && !source) void load(current, true);
  };
  el("seedream").onclick = () => {
    if (current && source) void load(current, false);
  };
  dialog.onclose = () => {
    revision++;
    current = undefined;
    frame.replaceChildren();
    download.removeAttribute("href");
  };
  return load;
}
