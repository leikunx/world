import type { Game, Point } from "./game";
import { chemistryFronts } from "./chemistry-fronts";
import { luKey, luName, luStart } from "./lu-approach";
import "./chemistry-picker.css";

function walkPoint(key: string) {
  const walk = chemistryFronts.find((site) => site.key === key)?.walk;
  const [x, z] = walk ?? [];
  if (x !== undefined && z !== undefined) return { x, z };
}

const chapters = [
  {
    key: luKey,
    name: luName,
    angle: 0,
    point: luStart,
    image: new URL("./chemistry-b382392.webp", import.meta.url).href,
  },
  {
    key: "b382394",
    name: "化学楼",
    angle: 2,
    point: walkPoint("b382394"),
    image: new URL("./chemistry-b382394.webp", import.meta.url).href,
  },
  {
    key: "b387933",
    name: "化学报告厅",
    angle: 3,
    point: walkPoint("b387933"),
    image: new URL("./chemistry-b387933.webp", import.meta.url).href,
  },
];
const compass = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
const unavailable = "步行路线未找到";

function direction(from: Point, to?: Point) {
  if (!to) return "方向待核";
  const x = to.x - from.x;
  const z = to.z - from.z;
  if (Math.hypot(x, z) < 1) return "就在附近";
  const bearing = Math.round(Math.atan2(x, -z) / (Math.PI / 4));
  return "朝" + compass[(bearing + 8) % 8];
}

function length(from: Point, route: Point[]) {
  let total = 0;
  let last = from;
  for (const point of route) {
    total += Math.hypot(point.x - last.x, point.z - last.z);
    last = point;
  }
  return Math.ceil(total);
}

export function chemistryPicker(panel: HTMLElement, select: (n: number) => void, game: Game) {
  const strip = document.createElement("div");
  strip.id = "chemistryPicker";
  strip.hidden = true;
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", "化学化工学院 · 楼宇取景");
  const cards = chapters.map(({ key, name, angle, point, image }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.key = key;
    button.setAttribute("aria-pressed", "false");
    button.onclick = () => select(angle);

    const thumbnail = document.createElement("img");
    thumbnail.src = image;
    thumbnail.alt = "";
    thumbnail.decoding = "async";
    thumbnail.loading = "lazy";
    thumbnail.draggable = false;

    const title = document.createElement("strong");
    title.textContent = name;
    const bearing = document.createElement("span");
    bearing.className = "chemistry-direction";
    const distance = document.createElement("span");
    distance.className = "chemistry-distance";
    const access = document.createElement("span");
    access.className = "chemistry-access";
    access.textContent = "仅外观";
    const details = document.createElement("span");
    details.className = "chemistry-card-details";
    details.append(title, bearing, distance, access);
    button.append(thumbnail, details);
    strip.append(button);
    return { angle, point, button, bearing, distance };
  });
  panel.append(strip);

  let job: { frame?: number } | undefined;
  function* measure(from: Point, walkingRoute: typeof import("./walking-route").walkingRoute) {
    for (const { point, distance } of cards) {
      if (!point) continue;
      const route = yield* walkingRoute(game, point);
      distance.textContent = route ? `步行约 ${length(from, route)} 米` : unavailable;
    }
  }
  function startRoutes(from: Point) {
    const request: { frame?: number } = {};
    job = request;
    void import("./walking-route")
      .then(({ walkingRoute }) => {
        if (job !== request) return;
        const search = measure(from, walkingRoute);
        const step = () => {
          if (job !== request) return;
          const deadline = performance.now() + 2.5;
          do {
            if (search.next().done) {
              job = undefined;
              return;
            }
          } while (performance.now() < deadline);
          request.frame = requestAnimationFrame(step);
        };
        request.frame = requestAnimationFrame(step);
      })
      .catch(() => {
        if (job !== request) return;
        for (const { distance } of cards) distance.textContent = unavailable;
        job = undefined;
      });
  }

  return {
    display(angle: number) {
      const chapter = angle === 1 ? 0 : Math.min(angle, 3);
      for (const card of cards) {
        const selected = String(card.angle === chapter);
        if (card.button.getAttribute("aria-pressed") !== selected)
          card.button.setAttribute("aria-pressed", selected);
      }
      // Browsing another camera doesn't move the walker or restart the search.
      if (!strip.hidden) return;
      const { x, z } = game.subject;
      const from = { x, z };
      const walking = game.walkingOnGround;
      for (const card of cards) {
        card.bearing.textContent = direction(from, card.point);
        card.distance.textContent = !card.point
          ? unavailable
          : walking
            ? "正在计算步行距离"
            : "步行时可查距离";
      }
      strip.hidden = false;
      if (walking) startRoutes(from);
    },
    hide() {
      strip.hidden = true;
      if (job?.frame !== undefined) cancelAnimationFrame(job.frame);
      job = undefined;
    },
  };
}
