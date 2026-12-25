import * as T from "three";
import type { Lens } from "./camera";
import { allPlaces, catalog, type Landmark } from "./catalog";
import { el } from "./shell";

type Rect = { left: number; top: number; right: number; bottom: number };
const overlaps = (a: Rect, b: Rect) =>
  a.left < b.right + 4 && a.right > b.left - 4 && a.top < b.bottom + 4 && a.bottom > b.top - 4;

// Measure only after controls or viewport change. Avoid a DOM read following
// each marker translation while orbiting across the whole campus.
export function labels(lens: Lens, pick: (l: Landmark) => void) {
  const container = el("markers");
  // The centre of the track is beyond the right edge of a narrow arrival
  // photo. Anchor its label to the visible south straight in that case.
  const southStraight = new T.Vector3(-91, 0, -35);
  const pins = allPlaces.map((l) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.mark = l.place.id;
    btn.textContent = l.place.name;
    btn.onclick = () => pick(l);
    container.append(btn);
    return { l, btn, v: new T.Vector3(...l.place.pin), width: 0, height: 0 };
  });
  let w = 0,
    h = 0;
  let blocks: Rect[] = [];
  function measure() {
    const box = container.getBoundingClientRect();
    w = box.width;
    h = box.height;
    if (!w) return;
    for (const { btn } of pins) btn.hidden = false;
    for (const pin of pins) {
      pin.width = pin.btn.offsetWidth;
      pin.height = pin.btn.offsetHeight;
    }
    blocks = [];
    for (const n of document.querySelectorAll<HTMLElement>(
      "#tools .views,#tools .pickers,#rail,#zoom,#summary,#detail,#status,#sky-views,#sky-location,.sky-search,#sky-tools,#sky-modes,#sky-lists,#sky-pad,#sky-hint",
    )) {
      const r = n.getBoundingClientRect();
      if (r.width && r.height)
        blocks.push({
          left: r.left - box.left,
          top: r.top - box.top,
          right: r.right - box.left,
          bottom: r.bottom - box.top,
        });
    }
  }
  function draw(visible: boolean, active?: Landmark, district = false, arrival = false, angle = 0) {
    const boxes = blocks.slice();
    // A fractional translation lets the compositor resample all six arrival
    // labels differently as street and campus layers finish loading. Anchor
    // the text to device pixels, keeping the world projection at full precision.
    const scale = window.devicePixelRatio || 1;
    const snap = (px: number) => Math.round(px * scale) / scale;
    const far = district && lens.pose.span > 670;
    const base = pins;
    const ordered = active
      ? [...base.filter((p) => p.l === active), ...base.filter((p) => p.l !== active)]
      : base;
    const detail = lens.pose.span < 218;
    const approach = arrival && !detail && !far;
    for (const { l, btn, v, width, height } of ordered) {
      const selected = l === active;
      if (l.alternate) v.set(...(selected && angle === 2 ? l.alternate.pin : l.place.pin));
      const street = l.area === "周边街区";
      const center = far && l.place.id === "clock" && !selected;
      const text = center ? "明德中学" : l.place.name;
      btn.classList.toggle("school", center);
      if (center) btn.onclick = () => el("overview").click();
      else if (l.place.id === "clock") btn.onclick = () => pick(l);
      if (btn.textContent !== text) btn.textContent = text;
      btn.classList.toggle("street", street);
      // Leave the crossing, school gate and entire plaza visible between
      // the two callouts. Zooming in brings back the full set of labels.
      const id = l.place.id;
      const side = !approach ? 0 : id === "gate" ? -1 : id === "shuxiang" ? 1 : 0;
      btn.classList.toggle("approach", !!side);
      const primary =
        side ||
        id === "clock" ||
        id === "track" ||
        id === "lake" ||
        (street && l.category === "小区");
      let show =
        visible &&
        (!approach || !!primary) &&
        (selected ||
          (street
            ? district && (l.category !== "楼栋" || lens.pose.span < 580)
            : far
              ? center
              : detail || catalog.indexOf(l) < 11));
      if (show) {
        let { x, y } = lens.project(v);
        if (approach && id === "track" && x + width / 2 >= w - 4)
          ({ x, y } = lens.project(southStraight));
        const actualWidth = width + (center ? 16 : 0);
        const gap = w < 365 && side === 1 ? 21 : Math.max(31, Math.min(68, 22 * lens.pixels()));
        const left = x - actualWidth / 2 + side * (gap + actualWidth / 2),
          top = y - (side ? height / 2 : height + 13),
          right = left + actualWidth,
          bottom = side ? top + height : y + 4;
        const b = { left, top, right, bottom };
        show =
          left >= 4 &&
          top >= 4 &&
          right < w - 4 &&
          bottom < h - 4 &&
          !boxes.some((rect) => overlaps(rect, b));
        if (show) {
          // Give a selected detail breathing room. Nearby labels may
          // otherwise cover the arch or pavilion directly below its pin.
          if (selected && lens.pose.span <= 45) {
            const radius = Math.min(118, lens.pixels() * 5);
            boxes.push({
              left: x - radius,
              right: x + radius,
              top: y - radius,
              bottom: y + radius,
            });
          }
          boxes.push(b);
          btn.style.transform = "translate3d(" + snap(left) + "px," + snap(top) + "px,0)";
        }
      }
      if (selected) btn.setAttribute("aria-current", "true");
      else btn.removeAttribute("aria-current");
      btn.hidden = !show;
    }
  }
  return { measure, draw };
}
