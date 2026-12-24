import * as T from "three";
import { boundary, inside, places, type Place, theta } from "./site";
import { el } from "./hud";

function initialView() {
  return innerWidth / innerHeight < 0.86 ? { yaw: 0.94, pitch: 1.16 } : { yaw: 0.41, pitch: 0.74 };
}

// Project the campus perimeter, including a margin for tree crowns and the
// plinth. The building grid is rotated from geographic north by theta.
const outline = boundary.flatMap(([x, z]) => [new T.Vector3(x, -6, z), new T.Vector3(x, 12, z)]);
const north = new T.Vector3(-Math.sin(theta), 0, -Math.cos(theta));
const ground = boundary.map(([x, z]) => new T.Vector3(x, 0, z));
const edges = ground.slice(1).map((end, i) => new T.Line3(ground[i], end));

// A second attachment point on the same roof, path or pond keeps compact
// labels on their landmarks when a neighbouring label occupies the centre.
const alternatives: Record<string, Place["pin"][]> = {
  library: [
    [93, 23, -84],
    [122, 19, -84],
  ],
  lake: [
    [136, 4, -123],
    [140, 4, -87],
  ],
  garden: [
    [16, 6, -53],
    [30, 6, -13.9],
  ],
  walk: [[68.8, 6, -130]],
  gym: [[-65, 18, 36]],
  track: [[-108, 4, -43]],
  sizhen: [
    [95, 21, 10],
    [129, 21, 10],
  ],
};
function overlaps(a: DOMRect, b: DOMRect, padding: number) {
  return (
    a.left < b.right + padding &&
    a.right > b.left - padding &&
    a.top < b.bottom + padding &&
    a.bottom > b.top - padding
  );
}
export function aerial(travel: (p: Place) => void) {
  let preset = initialView();
  const look = { ...preset, zoom: 1, adjust, home };
  const overlay = el("overlay");
  const compass = document.createElement("button");
  compass.id = "compass";
  compass.type = "button";
  compass.title = "重置鸟瞰 · Home";
  compass.setAttribute("aria-label", "重置鸟瞰");
  compass.innerHTML = "<div><b>北</b><i></i></div><small>50 m</small>";
  overlay.append(compass);
  const scale = compass.querySelector("small")!;
  const layer = el("markers");
  const camera = new T.OrthographicCamera(-300, 300, 300, -300, 1, 2000);
  let show = true;
  const markers = places.map((p) => {
    const btn = document.createElement("button");
    btn.textContent = p.name;
    btn.onclick = () => travel(p);
    layer.append(btn);
    const pins = [p.pin, ...(alternatives[p.id] ?? [])].map((anchor) => new T.Vector3(...anchor));
    return { pins, btn, width: 0, height: 0 };
  });
  const controls = [
    ...overlay.querySelectorAll<HTMLElement>(".brand, nav, .aerial, footer, #credit, #hint"),
  ];
  const ribbon = el("ribbon");
  const extent = new T.Box3(),
    focus = new T.Vector3(),
    nearest = new T.Vector3(),
    v = new T.Vector3();
  let measured = "",
    blocks: DOMRect[] = [];
  let top = 0,
    bottom = 0,
    reach = 0,
    pixels = 1,
    panned = false;

  function home() {
    preset = initialView();
    Object.assign(look, preset, { zoom: 1 });
    panned = false;
  }

  // Undo the overhead camera's pitch foreshortening and yaw for a ground
  // displacement given in projected metres, positive right and down.
  function onGround(x: number, y: number) {
    const c = Math.cos(look.yaw),
      s = Math.sin(look.yaw),
      z = y / Math.sin(look.pitch);
    return v.set(c * x + s * z, 0, c * z - s * x);
  }

  function adjust(zoom: number, x: number, y: number, dx = 0, dy = 0) {
    const before = pixels * look.zoom;
    look.zoom = T.MathUtils.clamp(zoom, 0.66, 3.8);
    const after = pixels * look.zoom;
    // Keep the same ground point under the moving pinch centre or mouse.
    x -= innerWidth / 2;
    y -= (innerHeight + top - bottom) / 2;
    focus.add(onGround((x - dx) / before - x / after, (y - dy) / before - y / after));
    panned = true;
  }

  function boundFocus() {
    // Clamp to the parcel itself. A rectangular bound would allow the camera
    // to lose the campus at the corners of the rotated view.
    if (inside(focus.x, focus.z, boundary)) return;
    let distance = Infinity;
    for (const edge of edges) {
      edge.closestPointToPoint(focus, true, v);
      const d = v.distanceToSquared(focus);
      if (d < distance) {
        nearest.copy(v);
        distance = d;
      }
    }
    focus.copy(nearest);
  }

  function measure() {
    const width = innerWidth,
      height = innerHeight;
    measured = width + "x" + height;
    if (look.yaw === preset.yaw && look.pitch === preset.pitch) {
      preset = initialView();
      Object.assign(look, preset);
    }
    const compact = width <= 780 || height <= 490;
    reach = compact ? 72 : 120;
    compass.style.width = reach + "px";
    const short = height <= 550 && width > height;
    const wide = short && width >= 548 && width / height > 1.54;
    top = wide ? height * 0.07 : Math.max(height * 0.095, compact ? 65 : 80);
    bottom = wide ? height * 0.065 : Math.max(height * 0.1, short ? 80 : width <= 1140 ? 138 : 102);
    if (document.body.classList.contains("clean")) return;
    for (const { btn } of markers) btn.hidden = false;
    blocks = controls
      .map((n) => {
        const b = n.getBoundingClientRect();
        // Keep clear of the hint throughout its eight-pixel entrance.
        return n.id === "hint" ? new DOMRect(b.x, b.y - 8, b.width, b.height + 8) : b;
      })
      .filter((b) => b.width > 0);
    blocks.push(compass.getBoundingClientRect());
    for (const m of markers) {
      m.width = m.btn.offsetWidth;
      m.height = m.btn.offsetHeight;
    }
  }

  function labels() {
    const boxes = [...blocks];
    if (ribbon.classList.contains("show")) boxes.push(ribbon.getBoundingClientRect());
    for (const { pins, btn, width, height } of markers) {
      let visible = false;
      if (show)
        for (const pin of pins) {
          v.copy(pin).project(camera);
          const x = (innerWidth * (1 + v.x)) / 2,
            y = (innerHeight * (1 - v.y)) / 2 - 12;
          const box = new DOMRect(x - width / 2, y - height, width, height);
          const stem = new DOMRect(x, y, 1, 13);
          if (
            box.left < 5 ||
            box.right > innerWidth - 5 ||
            box.top < 5 ||
            stem.bottom > innerHeight - 1 ||
            boxes.some((b) => overlaps(box, b, 4) || overlaps(stem, b, 1))
          )
            continue;
          visible = true;
          btn.style.left = x + "px";
          btn.style.top = y + "px";
          boxes.push(box, stem);
          break;
        }
      btn.hidden = !visible;
    }
  }

  function update() {
    if (measured !== innerWidth + "x" + innerHeight) measure();
    const { yaw, pitch, zoom } = look;
    camera.position.setFromSphericalCoords(640, Math.PI / 2 - pitch, yaw);
    camera.lookAt(0, 0, 0);
    const inverse = camera.quaternion.clone().invert();
    extent.makeEmpty();
    for (const point of outline) extent.expandByPoint(v.copy(point).applyQuaternion(inverse));
    const { min, max } = extent;
    pixels = Math.min(
      (innerWidth * 0.91) / (max.x - min.x),
      Math.max(innerHeight * 0.38, innerHeight - top - bottom) / Math.max(280, max.y - min.y),
    );
    const mx = (min.x + max.x) / 2,
      my = (min.y + max.y) / 2;
    if (panned) boundFocus();
    else focus.copy(onGround(mx, -my));
    v.copy(focus).applyQuaternion(inverse);
    const cx = v.x,
      cy = v.y + (top - bottom) / (2 * zoom * pixels);
    const offset = Math.hypot(v.x - mx, v.y - my) * pixels * zoom;
    overlay.classList.toggle("magnified", zoom > 1.15 || offset > 20);
    camera.left = cx - innerWidth / (2 * pixels);
    camera.right = cx + innerWidth / (2 * pixels);
    camera.top = cy + innerHeight / (2 * pixels);
    camera.bottom = cy - innerHeight / (2 * pixels);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    v.copy(north).applyQuaternion(inverse);
    compass.style.setProperty("--north", Math.atan2(v.x, v.y) + "rad");
    const maxMetres = reach / (pixels * zoom);
    const unit = 10 ** Math.floor(Math.log10(maxMetres));
    const metres = unit * (maxMetres >= unit * 5 ? 5 : maxMetres >= unit * 2 ? 2 : 1);
    compass.style.setProperty("--scale", metres * pixels * zoom + "px");
    const caption = Number(metres.toPrecision(2)) + " m";
    if (scale.textContent !== caption) scale.textContent = caption;
    labels();
    return camera;
  }
  // Restoring a hidden HUD may happen without another camera frame.
  new ResizeObserver(() => {
    if (layer.offsetWidth) {
      measure();
      labels();
    }
  }).observe(layer);
  ribbon.addEventListener("transitionend", () => {
    if (layer.offsetWidth) labels();
  });
  el("labels").setAttribute("aria-pressed", "true");
  el("labels").onclick = () => {
    show = !show;
    el("labels").setAttribute("aria-pressed", String(show));
    labels();
  };
  return { look, update };
}
