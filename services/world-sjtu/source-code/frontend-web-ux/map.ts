import { loadRadar, radarImage } from "./resources";
import { closest, focus, place, type Place, type Saved } from "./places";
import { box, button, modal, el, close, directory, toast, distance } from "./ui";
export type Point = [number, number];
export type Route = { target: Place; points: Point[]; approach?: number };
function paint(
  c: HTMLCanvasElement,
  p: Saved,
  route: Route | undefined,
  scale: number,
  small = false,
) {
  const img = radarImage(),
    ctx = c.getContext("2d")!;
  const w = c.width,
    h = c.height;
  const a = small ? p.x : 155,
    b = small ? p.y : 239;
  const X = (x: number) => (x - a) * scale + w / 2,
    Y = (y: number) => (b - y) * scale + h / 2;
  ctx.fillStyle = "#c1d1b1";
  ctx.fillRect(0, 0, w, h);
  if (img) ctx.drawImage(img, X(-1280), Y(1520), 2880 * scale, 2880 * scale);
  if (route) {
    ctx.beginPath();
    const list = route.points;
    const last = list.length - (route.approach ? 2 : 1);
    for (let i = 0; i <= last; i++) ctx.lineTo(X(list[i][0]), Y(list[i][1]));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "white";
    ctx.lineWidth = small ? 9 : 13;
    ctx.stroke();
    ctx.strokeStyle = "#b5303b";
    ctx.lineWidth = small ? 5 : 8;
    ctx.stroke();
    if (route.approach) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(X(list[last][0]), Y(list[last][1]));
      ctx.lineTo(X(list[last + 1][0]), Y(list[last + 1][1]));
      ctx.lineCap = "butt";
      ctx.setLineDash(small ? [6, 4] : [8, 6]);
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.lineWidth = small ? 3 : 5;
      ctx.strokeStyle = "#982937";
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = "#982937";
    ctx.beginPath();
    ctx.arc(X(route.target.door.x), Y(route.target.door.y), small ? 6 : 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(X(p.x), Y(p.y));
  ctx.rotate(p.yaw);
  const k = small ? 1 : 1.35;
  ctx.scale(k, k);
  const fill = ctx.createRadialGradient(0, 0, 3, 0, 0, 85);
  fill.addColorStop(0, "#a1263899");
  fill.addColorStop(1, "#a1263800");
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 85, -2.24, -0.9);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(13, 14);
  ctx.lineTo(0, 9);
  ctx.lineTo(-13, 14);
  ctx.closePath();
  ctx.strokeStyle = "white";
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.fillStyle = "#ac2236";
  ctx.fill();
  ctx.restore();
}
export function radar(c: HTMLCanvasElement, p: Saved, redraw: () => void) {
  c.width = c.height = 224;
  let last = "";
  function image() {
    return loadRadar(() => true)
      .then(() => {
        last = "";
        redraw();
      })
      .catch(() => {
        last = "";
      });
  }
  function render(route?: Route) {
    const key = [
      Math.round(p.x),
      Math.round(p.y),
      Math.round(p.yaw * 37),
      p.mode,
      route?.target.key,
      route?.points.length,
    ].join();
    if (key === last) return;
    last = key;
    paint(c, p, route, p.mode === "fly" ? 0.36 : 0.96, true);
  }
  return { render, image };
}
export function atlasMap(
  p: Saved,
  route: Route | undefined,
  select: (dest: Place) => void,
  cancel: () => void,
) {
  const b = modal("闵行校区地图", "large-map");
  const map = box(b, "map-layout");
  const c = el(map, "canvas");
  c.width = 1440;
  c.height = 1080;
  const nodes = focus.slice(0, 11).filter((id) => ![155, 372, 7].includes(id));
  const x = (x: number) => (x - 155) * 0.485 + 720,
    y = (y: number) => (239 - y) * 0.485 + 540;
  const open = (p: Place) => {
    close();
    select(p);
  };
  for (const id of nodes) {
    const site = place(id),
      pin = button(map, site.name, () => open(site), undefined, "mark");
    pin.dataset.place = site.key;
    pin.style.left = clamp01(x(site.x) / 1440) * 100 + "%";
    pin.style.top = clamp01(y(site.y) / 1080) * 100 + "%";
  }
  const redraw = () => paint(c, p, route, 0.485);
  redraw();
  loadRadar(() => true)
    .then(redraw)
    .catch(() => toast("地图暂时不可用，仍可按地点名查找"));
  c.onclick = (e) => {
    const r = c.getBoundingClientRect();
    const xx = 155 + ((1440 * (e.clientX - r.left)) / r.width - 720) / 0.485;
    const yy = 239 - ((1080 * (e.clientY - r.top)) / r.height - 540) / 0.485;
    open(closest(xx, yy).loc);
  };
  const actions = box(b, "actions");
  button(actions, "搜索地点", () => directory(select, p), "search", "primary");
  button(actions, "全景沙盘", () => location.assign("/sky-view?mode=sandbox"), "layers");
  if (route?.approach) {
    const tail = p.mode === "walk" ? "请沿可通行的步道靠近。" : "建议下车步行。";
    el(
      b,
      "p",
      "meta",
      "虚线为路网终点到目的地的直线距离，约 " + distance(route.approach) + "。" + tail,
    );
  }
  if (route)
    button(
      b,
      "取消前往" + route.target.name,
      () => {
        cancel();
        close();
      },
      "close",
    );
  el(b, "p", "meta", "点地图选择附近地点。© OpenStreetMap contributors");
}
function clamp01(n: number) {
  return Math.min(0.88, Math.max(0.11, n));
}
