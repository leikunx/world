import { panelStyles, type Action } from "../hud";
import { findPlace, type Place } from "../places";
import { buildings, address, levelName, destination, lookup, type Stop } from "./directory";
import { sketch } from "./plan";
import css from "./finder.css?inline";
panelStyles(css);

export function openFinder(action: (key: Action, p?: Place) => void, initial: string) {
  if (document.getElementById("campus-floors")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "campus-floors";
  dialog.setAttribute("aria-labelledby", "finder-title");
  dialog.innerHTML = `<header>
 <div><small>XMUM　/　FLOOR GUIDE</small><h2 id="finder-title">楼层导览</h2></div>
 <button type="button" class="switch-rooms">室内漫游</button>
 <button type="button" aria-label="关闭楼层导览" autofocus>×</button></header>
 <div class="floors-content"><div class="floors-index">
 <input type="search" aria-label="搜索室内地点" placeholder="楼号、房号、中文或英文" autocomplete="off"/>
 <div class="floors-options" role="group" aria-label="楼宇">
 <button type="button">全部</button>${Object.keys(buildings)
   .map((key) => `<button type="button">${key}</button>`)
   .join("")}
 </div>
 <div class="floors-results" aria-label="室内地点" role="group"></div></div>
 <section class="floor-detail" aria-live="polite"></section></div>`;
  const one = <T extends HTMLElement>(q: string) => dialog.querySelector<T>(q)!;
  const query = one<HTMLInputElement>("input");
  const detail = one("section");
  const list = one(".floors-results");
  const close = one("header [autofocus]");
  const toggle = one<HTMLButtonElement>(".switch-rooms");
  const content = one(".floors-content");
  let rooms: ReturnType<typeof import("./visits").visits> | undefined;
  const linkedRoom = () => /^#room=(\d{3})$/.exec(location.hash)?.[1];
  function followLink() {
    if (!dialog.open) return;
    const id = linkedRoom();
    if (!content.hidden && id) toggle.click();
    else rooms?.follow(id);
  }
  toggle.onclick = async () => {
    if (toggle.hasAttribute("aria-busy")) return;
    toggle.setAttribute("aria-busy", "true");
    try {
      if (!rooms) {
        const { visits } = await import("./visits");
        if (!dialog.open) return;
        rooms = visits(dialog, query.value);
      }
      const visiting = !content.hidden;
      content.hidden = visiting;
      rooms.page.hidden = !visiting;
      rooms.follow(visiting ? linkedRoom() : undefined);
      one("#finder-title").textContent = visiting ? "室内漫游" : "楼层导览";
      toggle.textContent = visiting ? "楼层导览" : "室内漫游";
      if (!visiting && location.hash.startsWith("#room="))
        history.replaceState(history.state, "", location.pathname + location.search);
    } catch {
      toggle.textContent = "重新载入漫游";
    } finally {
      toggle.removeAttribute("aria-busy");
    }
  };
  const tabs = Array.from(dialog.querySelectorAll<HTMLButtonElement>(".floors-options button"));
  let building = "";
  let chosen: Stop | undefined;
  function activate(s: Stop) {
    chosen = s;
    for (const b of list.querySelectorAll("button"))
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.key === s.name + "|" + s.building + "|" + s.floor),
      );
    detail.hidden = false;
    const map = sketch(s);
    detail.innerHTML = `<button type="button" class="floor-back">‹ 返回列表</button>
  <div class="floor-address">${buildings[s.building]}　/　${levelName(s)}</div>
  <h3>${s.name}</h3><div lang="en">${s.en}</div>
  <strong>${s.code ? address(s) : s.mark ? "图书馆 · " + s.mark + " 区" : levelName(s)}</strong>
  <p>${s.note}</p>${map ? `<figure>${map}<figcaption>依据图书馆楼层图绘制，位置与比例为示意。</figcaption></figure>` : ""}
  <div class="floor-cta"><button type="button">查看楼宇</button><button type="button">步行至楼前</button></div>
  <small>路线以楼前为终点。开放时间、门号和准入条件请以现场为准。</small>`;
    detail.scrollTop = 0;
    one(".floor-back").onclick = () => {
      dialog.classList.remove("view-floor");
      list.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    };
    detail.querySelectorAll<HTMLButtonElement>("div.floor-cta button").forEach(
      (b, i) =>
        (b.onclick = () => {
          dialog.close();
          action(i ? "navigate" : "inspect", findPlace(destination(s.building)));
        }),
    );
  }
  function show() {
    dialog.classList.remove("view-floor");
    const items = lookup(query.value).filter((s) => !building || s.building === building);
    for (const [i, b] of tabs.entries())
      b.setAttribute("aria-pressed", String(i === 0 ? !building : building === b.textContent));
    list.replaceChildren();
    if (!items.length) {
      chosen = undefined;
      detail.hidden = true;
      list.innerHTML = "<p>暂未收录这个地点。可试试楼号或英文简称。</p>";
      return;
    }
    for (const s of items) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.key = s.name + "|" + s.building + "|" + s.floor;
      b.innerHTML = `<span>${s.name}<small>${address(s)}</small></span><i aria-hidden="true">›</i>`;
      b.onclick = () => {
        activate(s);
        dialog.classList.add("view-floor");
        if (one(".floor-back").offsetWidth) one(".floor-back").focus({ preventScroll: true });
      };
      list.append(b);
    }
    list.scrollTop = 0;
    activate(items[0]!);
  }
  query.value = lookup(initial).length ? initial : "";
  query.oninput = show;
  query.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing && chosen) {
      e.preventDefault();
      list.querySelector("button")?.click();
    }
  };
  tabs.forEach(
    (button, i) =>
      (button.onclick = () => {
        building = i ? button.textContent! : "";
        query.value = "";
        show();
      }),
  );
  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    window.removeEventListener("hashchange", followLink);
    dialog.remove();
    if (location.hash.startsWith("#room="))
      history.replaceState(history.state, "", location.pathname + location.search);
  };
  dialog.onkeydown = (e) => {
    e.stopPropagation();
    if (
      e.key === "Escape" &&
      !content.hidden &&
      dialog.classList.contains("view-floor") &&
      one(".floor-back").offsetWidth
    ) {
      e.preventDefault();
      one(".floor-back").click();
    }
  };
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  document.body.append(dialog);
  show();
  dialog.showModal();
  window.addEventListener("hashchange", followLink);
  followLink();
}
