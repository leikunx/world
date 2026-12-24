import "./directory.css";
import { levels, type Level } from "./levels";
import type { Point } from "../geography";
import { lobby, type Office, type Station } from "./offices";
import { deskNames } from "./jobs";
import { reviewed } from "./logbook";

export function directory(
  menu: HTMLDialogElement,
  o: Office,
  current: Level,
  go: (level: Level, s?: Station) => void,
  out: () => void,
) {
  const all = levels(o.id);
  const byDesk = (l: Level, s: Station) => reviewed(o.id, l.floor, s.id);
  const count = (l: Level) => l.stations.filter((s) => byDesk(l, s)).length;
  const total = all.reduce((n, l) => n + count(l), 0);
  menu.dataset.directory = "true";
  menu.innerHTML = `<form method="dialog"><button class="close" aria-label="关闭楼层导览">×</button></form>
    <div class="eyebrow">${o.name} · ${current.label} · ${total} / ${all.reduce((n, l) => n + l.stations.length, 0)} 已完成</div>
    <h2 id="trip-heading">楼层与工位</h2>
    <div class="floor-list" role="group" aria-label="选择楼层"></div>
    <div id="bay-info"><strong></strong><p></p></div>
    <div id="seats" role="group" aria-label="走向工位"></div>
    <div class="floor-actions"><button id="exit-building">走到楼外</button><button id="visit-floor"></button></div>
    <small>公区与工位为游戏设计。选公区或工位后会自动步行，跨层时会乘电梯。</small>`;
  const list = menu.querySelector(".floor-list")!,
    info = menu.querySelector("#bay-info")!;
  const seats = menu.querySelector("#seats")!,
    travel = menu.querySelector<HTMLButtonElement>("#visit-floor")!;
  const selected = new Map<Level, HTMLButtonElement>();
  menu.querySelector<HTMLButtonElement>("#exit-building")!.onclick = () => {
    menu.close();
    out();
  };
  function choose(l: Level) {
    for (const [item, b] of selected) b.setAttribute("aria-pressed", String(l === item));
    info.querySelector("strong")!.textContent = l.label + "  ·  " + l.name;
    info.querySelector("p")!.textContent = l.note;
    seats.replaceChildren();
    for (const s of l.stations.slice().sort((a, b) => a.u - b.u)) {
      const btn = document.createElement("button");
      btn.dataset.seat = s.id;
      btn.innerHTML = `<b>${s.id}${byDesk(l, s) ? " ✓" : ""}</b><span>${deskNames[s.id]}</span>`;
      btn.onclick = () => {
        menu.close();
        go(l, s);
      };
      seats.append(btn);
    }
    travel.textContent = l === current ? "逛本层公区" : "去 " + l.label + " 逛公区";
    travel.onclick = () => {
      menu.close();
      go(l);
    };
  }
  for (const l of all) {
    const b = document.createElement("button");
    b.dataset.floor = String(l.floor);
    if (l === current) b.setAttribute("aria-current", "location");
    const done = count(l);
    const mark = done === l.stations.length ? "✓" : done + "/" + l.stations.length;
    b.innerHTML = `<b>${l.label}</b><span>${l.name}</span>${done ? "<i>" + mark + "</i>" : ""}`;
    b.onclick = () => choose(l);
    selected.set(l, b);
    list.append(b);
  }
  choose(current);
  menu.showModal();
}

export function floorMap(
  ctx: CanvasRenderingContext2D,
  office: Office,
  l: Level,
  path: Point[],
  player: Point,
) {
  ctx.save();
  ctx.translate(...lobby(office));
  ctx.rotate(office.angle);
  ctx.fillStyle = "#183741";
  ctx.fillRect(-44, -44, 88, 88);
  ctx.lineWidth = 0.18;
  const entrance = l.floor === 1;
  const minX = entrance ? -7.43 : -8.56,
    back = entrance ? -15.68 : -17.1;
  ctx.fillStyle = "#e8e3cf";
  ctx.fillRect(minX, back, -minX * 2, (entrance ? 0 : 1.53) - back);
  if (entrance) ctx.fillRect(-1.34, -0.2, 2.68, 6.45);
  for (const [x, z, w, d] of l.blocks) {
    ctx.fillStyle = "#8c9b8c";
    ctx.fillRect(x - w / 2, z - d / 2, w, d);
  }
  ctx.fillStyle = "#ce7e37";
  ctx.fillRect(5.19, -7.33, 2.12, 2.45);
  ctx.lineWidth = 0.28;
  if (path.length) {
    ctx.strokeStyle = "#00ad95";
    ctx.beginPath();
    ctx.moveTo(...player);
    for (const q of path) ctx.lineTo(...q);
    ctx.stroke();
  }
  for (const s of l.stations) {
    ctx.fillStyle = "#104958";
    ctx.fillRect(s.u - 0.96, s.v - 0.63, 1.92, 1.24);
    ctx.fillStyle = "#336959";
    ctx.beginPath();
    ctx.arc(s.u, s.seat, 0.37, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
}
