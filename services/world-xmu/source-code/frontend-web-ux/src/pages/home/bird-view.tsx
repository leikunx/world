/** @jsxImportSource ../../shared/dom */
import { haiyunEdgeStop } from "./haiyun-edge-stops";
import { haiyunWingForKey } from "./haiyun-wings";
import { canonicalHaiyunDiningKey } from "./haiyun-dining-address";
import { haiyunServiceRelated } from "./haiyun-services";
import { haiyunLibraryKey } from "./library-address";
import { furongTunnelKey, tunnelDirectoryStops } from "./tunnel-directory";
import { isArchivalNumberedBuilding } from "./numbered-building-presentation";
import { canonicalFurongPlaceKey } from "./furong-facilities";
import { chengzhiCafe, chengzhiCafeExterior, nanguangRestroomExterior } from "./nanguang-services";
import { dongyuanUnicomExterior } from "./dongyuan-services";
import { lingyunDiningExterior, lingyunDiningReference } from "./lingyun-services";
import { arrivalFraming, type PrepareArrival } from "./atlas";
import { Vector3, type Scene, type DirectionalLight, type PerspectiveCamera } from "three";
import {
  directoryPlaces,
  matchingCafes,
  matchingDirectoryHistory,
  matchingParkingApproach,
  matchingService,
  matchingWise,
  publicMap,
  searchPlaces,
  walkStart,
  walkTarget,
  type Place,
} from "./campus-index";
import { eastKey, eastOutline, eastNotice } from "./east-slope";
import { aedArea } from "./aed-areas";
import { hostFacility } from "./host-facility";
import { yifuCafe } from "./yifu-cafe";
import {
  nearbyFacility,
  economicsCafeHost,
  economicsCafeReferenceLabel,
} from "./nearby-facilities";
import { museumVisit } from "./museum-tour";
import { mobileOverview } from "./mobile-overview";
import { birdCamera } from "./bird-camera";
import { distance, type Game, type Point, type WalkTarget } from "./game";
import { sunVector } from "./light-study";
import { terrainHeight } from "./relief";
import origins from "../../../../../data/survey/xmu-map/label-origins.json" with { type: "json" };
import "./bird-view.css";

const el = (id: string) => document.getElementById(id)!;
// Both the building and the dining POI lead to the same public door.
const approaches: Record<string, [string, string]> = {
  科学艺术中心: [
    "西广场大阶",
    "从映雪楼一侧的西广场上宽阶，左手是芙蓉湖。门廊可步行，游戏内剧场未开放。",
  ],
  科艺中心侧梯: [
    "芙蓉路南梯",
    "从芙蓉路直上二楼门廊，游戏内剧场未开放。去西广场大阶，请搜「科艺中心西梯」。",
  ],
  芙蓉餐厅: ["一至三楼", "从中庭左侧上二楼，在平台向右折返上三楼，再右转进入连廊。"],
  南光餐厅: ["一至二楼", "从东门直走上楼，在半层平台向右折返到二楼。"],
};
function Explorer() {
  return (
    <section id="bird" hidden aria-label="思明校区鸟瞰">
      <div className="birdFind">
        <div className="birdSearch">
          <button
            id="birdDirectory"
            title="全部地点"
            aria-label="打开地点目录"
            aria-expanded="false"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m3 8 9-5 9 5M3 10h18M5 13v5m5-5v5m4-5v5m5-5v5M3 21h18" />
            </svg>
          </button>
          <input
            id="birdSearch"
            type="search"
            autocomplete="off"
            spellcheck="false"
            placeholder="搜索思明校区楼宇、院系、景点"
            aria-label="搜索校园地点"
          />
          <button id="birdStarred" title="我的收藏" aria-label="只看收藏" aria-pressed="false">
            ☆
          </button>
        </div>
        <div id="birdResults" hidden>
          <div className="birdFilter">
            <select aria-label="筛选地点类别" id="birdFilter">
              <option value="">全部类别</option>
            </select>
            <small id="birdCount" role="status" />
            <button id="birdFold">收起</button>
          </div>
          <div id="birdList" aria-label="匹配地点"></div>
        </div>
      </div>
      <button id="birdExit">
        返回游戏 <kbd>Esc</kbd>
      </button>
      <svg id="birdBoundary" aria-hidden="true">
        <path id="birdTrace" />
        <path id="birdOffset" />
      </svg>
      <div id="birdLabels"></div>
      <span id="birdArrival" hidden />
      <div className="birdTools">
        <button id="birdNorth" aria-label="朝北" title="朝北">
          <span>北</span>
          <svg viewBox="0 0 24 24">
            <path d="M12 2 4 21l8-4 8 4Z" />
          </svg>
        </button>
        <button id="birdRotate" aria-label="转动视角" title="转动视角">
          ↻
        </button>
        <button id="birdZoomIn" aria-label="放大" title="放大">
          ＋
        </button>
        <button id="birdZoomOut" aria-label="缩小" title="缩小">
          −
        </button>
        <button id="birdReset" aria-label="全景复位" title="复位">
          <svg viewBox="0 0 24 24">
            <path d="M8 3H3v5m0 8v5h5m8 0h5v-5m0-8V3h-5" />
            <circle cx="12" cy="12" r="4" />
          </svg>
        </button>
        <button id="birdNames" aria-label="显示地名" title="地名" aria-pressed="true">
          名
        </button>
      </div>
      <div id="birdDetails" hidden>
        <div className="birdTitle">
          <div>
            <small id="birdKind" />
            <h2 id="birdName"></h2>
          </div>
          <button id="birdStar" aria-label="收藏地点" aria-pressed="false">
            ☆
          </button>
          <button id="birdClear" aria-label="取消选择">
            ×
          </button>
        </div>
        <p id="birdAlias"></p>
        <div id="tunnelChoices" role="group" aria-label="选择隧道会合点" hidden />
        <div className="birdLinks">
          <button id="birdRelated" hidden />
          <button id="birdLibraryDoor" hidden>
            分馆南门
          </button>
          <button id="birdWalk">在此步行</button>
          <button id="birdPoint">指引方向</button>
          <button id="birdScene">取景</button>
          <button id="birdMuseum" hidden>
            展馆
          </button>
          <a id="birdSource" target="_blank" rel="noopener noreferrer">
            校图 ↗
          </a>
        </div>
      </div>
      <div id="birdTip">拖动平移 · 滚轮缩放 · 右键拖动环视</div>
      <small id="birdCredit">
        思明校区 · 游戏示意　
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OSM
        </a>
      </small>
    </section>
  );
}

const canonicalPlaceKey = (key: string) => canonicalHaiyunDiningKey(canonicalFurongPlaceKey(key));
// Attach the survey location to the same directory entry as its saved keys.
const anchors = new Map(
  Object.entries(origins).map(([key, [x, z]]) => [canonicalPlaceKey(key), { x: x!, z: z! }]),
);
const bookmarkKey = "world-xmu:stars:v1";
function bookmarks() {
  try {
    const data = JSON.parse(localStorage.getItem(bookmarkKey) ?? "[]");
    if (Array.isArray(data))
      return new Set<string>(data.filter((v) => typeof v === "string").map(canonicalPlaceKey));
  } catch {
    /* local storage may be unavailable in private tabs */
  }
  return new Set<string>();
}

export function birdView(
  camera: PerspectiveCamera,
  sun: DirectionalLight,
  scene: Scene,
  game: Game,
  sunlight: (sun: DirectionalLight, extent: number) => void,
  close: () => void,
  follow: (point: WalkTarget, walked: boolean) => void,
  requestStations: () => void,
  prepareArrival: PrepareArrival,
) {
  document.body.append(Explorer());
  const detail = el("world").dataset.quality === "mobile" ? mobileOverview(scene, sun) : undefined;
  const root = el("bird"),
    labels = el("birdLabels"),
    results = el("birdResults");
  const active = () => !root.hidden;
  const search = el("birdSearch") as HTMLInputElement;
  const filter = el("birdFilter") as HTMLSelectElement;
  for (const k of new Set(directoryPlaces.map((p) => p.kind))) filter.add(new Option(k, k));
  const stars = bookmarks();
  let selected: Place | undefined;
  let comparison: { pin: Point; start: Point } | undefined;
  let shifted = false;
  const arrival = el("birdArrival"),
    offset = el("birdOffset");
  let favorites = false,
    names = true;
  const ranked = directoryPlaces
    .filter((p) => !isArchivalNumberedBuilding(p))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const view = birdCamera(camera, active, (x, y) => {
    if (!results.hidden) {
      fold(true);
      return;
    }
    let closest: Place | undefined;
    let best = 24;
    for (const p of ranked) {
      const q = project(p);
      const d = Math.hypot(x - q.x, y - q.y);
      if (q.depth >= -1 && q.depth <= 1 && d < best) {
        best = d;
        closest = p;
      }
    }
    choose(closest);
  });
  const scratch = new Vector3();
  function project(p: Point) {
    // The central ridge leaves the frame when the camera faces the west
    // steps. Anchor the selected label above the same flight the player
    // looks at. Keep the survey pin for the campus overview.
    const aim = selected?.key === "b382415" && p === selected ? selected.look : undefined;
    const x = aim?.[0] ?? p.x,
      z = aim?.[1] ?? p.z;
    const h = terrainHeight(x, z);
    const roof = game.roofHeight?.(x, z);
    scratch.set(x, Math.max(h + 3, roof ?? 0), z).project(camera);
    return {
      x: ((scratch.x + 1) * innerWidth) / 2,
      y: ((1 - scratch.y) * innerHeight) / 2,
      depth: scratch.z,
    };
  }
  function fold(hidden: boolean) {
    results.hidden = hidden;
    el("birdDirectory").setAttribute("aria-expanded", String(!hidden));
    if (hidden) search.blur();
    root.classList.toggle("searching", !hidden);
  }
  function star(id: string, value: boolean) {
    el(id).textContent = value ? "★" : "☆";
    el(id).setAttribute("aria-pressed", String(value));
  }
  const landscapeRange = 510;
  // Frame the approach from the same side as the pedestrian. A camera
  // over the opposite bank hides the entire west flight behind the roof.
  let inset = 0;
  function frameApproach(p: Place) {
    const { x, z, yaw } = walkStart(p);
    view.focus({ x, z }, 164);
    view.state.yaw = 0.2 - yaw;
    view.state.pitch = 0.61;
    inset = 0;
  }
  function clearCard(p: Place) {
    // Metres to the left of the entrance at the overview scale. Apply
    // only the difference on rotation to preserve manual panning and zoom.
    const shift = innerHeight <= 540 && innerWidth > innerHeight ? 26 : 0;
    if (shift === inset) return;
    const { yaw } = walkStart(p);
    view.state.x += (inset - shift) * Math.cos(yaw);
    view.state.z += (inset - shift) * Math.sin(yaw);
    inset = shift;
  }
  let service: ReturnType<typeof matchingService>;
  let wise: ReturnType<typeof matchingWise>;
  let cafe: ReturnType<typeof matchingCafes>[number] | undefined;
  let parking: ReturnType<typeof matchingParkingApproach>;
  let area: ReturnType<typeof aedArea>;
  let choiceGeneration = 0;
  function tunnelChoices(place?: Place) {
    const container = el("tunnelChoices");
    const generation = ++choiceGeneration;
    container.replaceChildren();
    container.hidden = place?.key !== furongTunnelKey;
    if (container.hidden) return;
    const current = () => generation === choiceGeneration && active();
    const destinations = tunnelDirectoryStops.map((stop) => {
      const button = document.createElement("button");
      const length = document.createElement("small");
      const label = stop.surface === "bore" ? "看画" : stop.name.slice(-2);
      button.dataset.tunnel = stop.key;
      button.title = stop.name;
      button.append(label, length);
      length.textContent = "直线 " + Math.round(distance(game.subject, walkStart(stop))) + " m";
      button.onclick = () => {
        if (!current()) return;
        choose(stop);
        el("birdPoint").focus({ preventScroll: true });
      };
      container.append(button);
      return { stop, length };
    });
    if (!game.walkingOnGround) return;
    // Compute real path distances on explicit selection, sharing the navigation
    // planner. Keep long tunnel and stair searches off the initial map frame.
    void import("./walking-route")
      .then(({ walkingRoute }) => {
        if (!current()) return;
        const points = destinations.map(({ stop, length }) => ({
          plan: walkingRoute(game, walkTarget(stop)),
          length,
        }));
        function advance() {
          if (!current()) return;
          const start = performance.now();
          while (points.length && performance.now() - start < 3) {
            const row = points.shift()!;
            const next = row.plan.next();
            if (!next.done) {
              points.push(row);
              continue;
            }
            if (!next.value?.length) continue;
            let from: { x: number; z: number } = game.subject,
              total = 0;
            for (const point of next.value) {
              total += distance(from, point);
              from = point;
            }
            row.length.textContent = "步行 " + Math.round(total) + " m";
          }
          if (points.length) requestAnimationFrame(advance);
        }
        requestAnimationFrame(advance);
      })
      .catch(() => {
        /* Straight-line labels remain valid offline. */
      });
  }
  let relatedKey: string | undefined;
  function showRelated(link?: Place["related"]) {
    const button = el("birdRelated");
    relatedKey = link?.key;
    button.hidden = !link;
    button.textContent = link?.label ?? "";
  }
  function choose(
    p?: Place,
    query = "",
    selectedCafe = p ? matchingCafes(p.key, query)[0] : undefined,
  ) {
    document.getElementById("birdSourceMore")?.remove();
    wise = p ? matchingWise(p.key, query) : undefined;
    service = p ? matchingService(p.key, query) : undefined;
    cafe = selectedCafe;
    parking = p && matchingParkingApproach(p.key, query);
    area = p && aedArea(p.key);
    fold(true);
    selected = p;
    last = "";
    comparison = undefined;
    arrival.hidden = true;
    offset.removeAttribute("d");
    root.classList.remove("comparing");
    tunnelChoices(p);
    showRelated(p ? (haiyunServiceRelated(p.key, !!service) ?? p.related) : undefined);
    el("birdLibraryDoor").hidden = p?.key !== "b390034";
    el("birdDetails").hidden = !p;
    el("birdTip").hidden = !!p;
    if (!p) return;
    if (p.kind === "交通") requestStations();
    const cafeStop = cafe === chengzhiCafe ? chengzhiCafeExterior : undefined;
    const pin =
      !area && !p.sourceOnly && !cafe && !parking && !service && !wise
        ? anchors.get(p.key)
        : undefined;
    if (pin) {
      const start = walkStart(p);
      comparison = { pin, start };
      root.classList.add("comparing");
      // Fit both points in the shorter screen dimension, including on
      // portrait phones. Rotating the view should keep both in sight.
      const span = distance(pin, start);
      const range = Math.max(330, span * (innerHeight <= 540 ? 6.2 : innerWidth < 680 ? 4.2 : 2.8));
      view.focus({ x: (pin.x + start.x) / 2, z: (pin.z + start.z) / 2 }, range);
      arrival.textContent = p.kind === "交通" ? "候车点" : "步行起点";
    } else if (area) view.focus(area.center, 210);
    else if (p.sourceOnly) view.focus(p, 210);
    else if (cafeStop) view.focus(cafeStop, 164);
    else if (parking || p.access || approaches[p.name]) frameApproach(p);
    else view.focus(p, p.kind === "校园风光" ? landscapeRange : 330);
    el("birdStar").hidden = false;
    const atEconomics = p.key === economicsCafeHost ? cafe : undefined;
    el("birdName").textContent =
      wise?.name ??
      (cafeStop ? cafe?.name : undefined) ??
      atEconomics?.name ??
      service?.name ??
      p.displayName ??
      p.name;
    el("birdKind").textContent = p.sourceOnly
      ? p.kind + " · " + p.access?.label
      : area
        ? p.kind + " · " + area.label
        : p.kind +
          "  /  " +
          ((cafeStop ? cafe?.label : undefined) ??
            (atEconomics ? economicsCafeReferenceLabel : undefined) ??
            wise?.access.label ??
            parking?.label ??
            service?.label ??
            p.access?.label ??
            approaches[p.name]?.[0] ??
            (p.key.startsWith("b") ? "校图区域" : "地点")) +
          "  ·  直线 " +
          Math.round(distance(game.subject, cafeStop ?? p.junction?.stop ?? walkStart(p))) +
          " 米";
    const hint = el("birdAlias");
    const medical = p.name.startsWith("AED");
    hint.textContent =
      area?.hint ??
      (medical
        ? "游戏仅标示附近楼宇，急救设备位置请查看厦大校图和现场标识。"
        : (p.access?.hint ?? approaches[p.name]?.[1] ?? p.aliases?.join(" · ") ?? ""));
    if (cafe) hint.textContent = cafe.name + " · " + cafe.label + "，" + cafe.hint;
    if (service) hint.textContent = service.hint;
    if (wise) hint.textContent = wise.access.hint;
    if (parking) hint.textContent = parking.hint;
    if (p.key === eastKey) hint.textContent = eastNotice;
    if (p.kind === "交通")
      hint.textContent =
        p.key === "p389912"
          ? "校图为名仕旧址，游戏在现行往珍珠湾方向站台候车。"
          : p.key === "p389909"
            ? "游戏在胡里山路边站候车，前往厦大白城。"
            : "游戏按公交图中的模拟站台定位。实际出行请查公交公告。";
    if (comparison) {
      const gap = Math.round(distance(comparison.pin, comparison.start));
      const from = p.key === "p389912" ? "校图旧址" : "校图标记";
      const label = p.kind === "交通" ? "游戏候车点" : "游戏步行起点";
      const separation = from + "距" + label + "约 " + gap + " 米。";
      hint.textContent = hint.textContent ? hint.textContent + " " + separation : separation;
    }
    if (haiyunEdgeStop(p.key)) hint.textContent += " 地图编号 " + p.key.slice(-5) + "。";
    hint.hidden = !hint.textContent;
    const link = el("birdSource") as HTMLAnchorElement;
    const source = service?.origin ?? cafe?.origin ?? p.origin;
    const origin = source?.url ?? publicMap(p);
    link.textContent = (source?.label ?? "校图") + " ↗";
    link.hidden = !origin;
    if (origin) link.href = origin;
    if (p.additionalOrigin) moreSource(link, p.additionalOrigin);
    const exhibit = museumVisit(p.key);
    el("birdScene").hidden = !p.view;
    el("birdScene").textContent = exhibit && exhibit === p.view ? "展馆取景" : "取景";
    el("birdMuseum").hidden = !exhibit || exhibit === p.view;
    const facility =
      p.key === nanguangRestroomExterior.key
        ? nanguangRestroomExterior
        : p.key === lingyunDiningReference.key
          ? lingyunDiningExterior
          : p.key === dongyuanUnicomExterior.key
            ? dongyuanUnicomExterior
            : (hostFacility(p.key) ?? nearbyFacility(p.key));
    const direct = comparison ? (p.kind === "交通" ? "去候车点" : "到步行起点") : "在此步行";
    el("birdWalk").textContent =
      medical || cafe || p.key === "p390046"
        ? "在楼外步行"
        : (facility?.directLabel ?? p.junction?.direct ?? direct);
    if (p.key === eastKey) el("birdWalk").textContent = "在坡顶步行";
    if (p.key === "furong-tunnel-murals") {
      el("birdWalk").textContent = "在画前步行";
      el("birdScene").textContent = "看墙绘";
    }
    if (p.key === "stop-17") el("birdScene").textContent = "看公寓主门";
    el("birdPoint").textContent = game.walkingOnGround
      ? cafe
        ? "导航到楼外"
        : (facility?.routeLabel ?? p.junction?.route ?? "步行导航")
      : "指引方向";
    // A documented service without a verified approach is an address
    // reference only. Do not present walking into a residence as a visit.
    const referenceOnly =
      p.key === furongTunnelKey || !!p.sourceOnly || (!!service && !service.exterior);
    el("birdWalk").hidden = !!area || referenceOnly;
    el("birdPoint").hidden = !!area || medical || referenceOnly;
    if (area || p.sourceOnly || cafeStop) {
      el("birdScene").hidden = true;
      el("birdMuseum").hidden = true;
    }
    const exterior = cafeStop ?? service?.exterior;
    if (exterior) {
      el("birdWalk").textContent = exterior.directLabel;
      el("birdPoint").textContent = game.walkingOnGround ? exterior.routeLabel : "指引方向";
    }
    if (wise) {
      el("birdWalk").textContent = "在经济楼外步行";
      if (game.walkingOnGround) el("birdPoint").textContent = "导航到经济楼外";
    }
    if (service || atEconomics) el("birdScene").hidden = true;
    star("birdStar", stars.has(p.key));
  }
  function showHistory(history: NonNullable<ReturnType<typeof matchingDirectoryHistory>>) {
    choose();
    el("birdDetails").hidden = false;
    el("birdTip").hidden = true;
    el("birdName").textContent = history.name;
    el("birdKind").textContent = history.label;
    showRelated(history.related);
    const hint = el("birdAlias");
    hint.textContent = history.hint;
    hint.hidden = false;
    for (const id of ["birdStar", "birdWalk", "birdPoint", "birdScene", "birdMuseum"])
      el(id).hidden = true;
    const link = el("birdSource") as HTMLAnchorElement;
    link.textContent = history.origin.label + " ↗";
    link.href = history.origin.url;
    link.hidden = false;
    if (history.additionalOrigin) moreSource(link, history.additionalOrigin);
  }
  function moreSource(link: HTMLAnchorElement, source: NonNullable<Place["additionalOrigin"]>) {
    const more = link.cloneNode(false) as HTMLAnchorElement;
    more.id = "birdSourceMore";
    more.href = source.url;
    more.textContent = source.label + " ↗";
    link.after(more);
  }
  function find() {
    const query = search.value;
    const rows = searchPlaces(query, filter.value).filter((p) =>
      favorites ? stars.has(p.key) : !!query.trim() || !isArchivalNumberedBuilding(p),
    );
    const history = favorites ? undefined : matchingDirectoryHistory(query, filter.value);
    const list = el("birdList");
    list.scrollTop = 0;
    // One building can host several documented services. Each search row
    // selects its own history while preserving the single building pin.
    const entries = rows.flatMap((p) => {
      const matches = matchingCafes(p.key, query);
      return (matches.length ? matches : [undefined]).map((cafe) => ({ p, cafe }));
    });
    const buttons = entries.map(({ p, cafe }) => {
      const item = document.createElement("button"),
        meta = document.createElement("small");
      item.dataset.key = p.key;
      const institute = matchingWise(p.key, query);
      const label =
        institute?.access.label ??
        aedArea(p.key)?.label ??
        matchingParkingApproach(p.key, query)?.label ??
        p.access?.label ??
        (p.key.startsWith("p") ? undefined : approaches[p.name]?.[0]);
      meta.textContent = p.kind + " · " + (label ?? (p.key.startsWith("b") ? "区域" : "地点"));
      const station = matchingService(p.key, query);
      const name = institute
        ? institute.name
        : station
          ? station.name + " · " + station.label
          : cafe
            ? cafe.name + " · " + cafe.label
            : (p.displayName ?? p.name);
      item.append((stars.has(p.key) ? "★  " : "") + name, meta);
      item.onclick = () => choose(p, query, cafe);
      return item;
    });
    if (history) {
      const item = document.createElement("button"),
        meta = document.createElement("small");
      meta.textContent = history.label;
      item.append(history.name, meta);
      item.onclick = () => showHistory(history);
      buttons.unshift(item);
    }
    el("birdCount").textContent =
      buttons.length + (history || entries.length > rows.length ? " 项" : " 处");
    list.replaceChildren(...buttons);
    if (!buttons.length)
      list.textContent = favorites ? "暂无匹配的收藏地点" : "没有匹配的地点，请换个名字试试";
    fold(false);
  }
  const clear = () => choose();
  const reset = () => {
    clear();
    view.reset();
  };
  el("birdDirectory").onclick = () => (results.hidden ? find() : fold(true));
  el("birdFold").onclick = () => fold(true);
  search.onfocus = search.oninput = filter.onchange = find;
  search.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) el("birdList").querySelector("button")?.click();
    if (e.key === "ArrowDown") {
      e.preventDefault();
      el("birdList").querySelector("button")?.focus();
    }
  };
  el("birdStarred").onclick = () => {
    favorites = !favorites;
    star("birdStarred", favorites);
    find();
  };
  el("birdLibraryDoor").onclick = () => {
    choose(directoryPlaces.find((p) => p.key === haiyunLibraryKey));
    el("birdStar").focus();
  };
  el("birdRelated").onclick = () => {
    const key = relatedKey;
    const place = key && directoryPlaces.find((p) => p.key === key);
    if (place) {
      choose(place);
      el("birdStar").focus();
    }
  };
  el("birdStar").onclick = () => {
    if (!selected) return;
    const key = selected.key;
    if (stars.has(key)) stars.delete(key);
    else stars.add(key);
    star("birdStar", stars.has(key));
    try {
      localStorage.setItem(bookmarkKey, JSON.stringify([...stars]));
    } catch {
      el("birdKind").textContent = "当前浏览器只能在本次漫游中收藏";
    }
  };
  el("birdClear").onclick = clear;
  el("birdExit").onclick = close;
  el("birdReset").onclick = reset;
  el("birdNorth").onclick = () => {
    view.state.yaw = 0;
  };
  el("birdRotate").onclick = () => view.turn(Math.PI / 6);
  el("birdZoomIn").onclick = () => view.zoom(0.72);
  el("birdZoomOut").onclick = () => view.zoom(1 / 0.72);
  el("birdNames").onclick = () => {
    names = !names;
    el("birdNames").setAttribute("aria-pressed", String(names));
  };
  function visit(walk: boolean) {
    if (!selected || area || selected.sourceOnly || selected.key === furongTunnelKey) return;
    const place = selected;
    const approach = parking;
    const selectedCafe = cafe;
    const selectedService = service;
    const selectedWise = wise;
    if (service && !service.exterior) return;
    const cafeStop = selectedCafe === chengzhiCafe ? chengzhiCafeExterior : undefined;
    const stop = service?.exterior;
    const outside =
      cafeStop ??
      (place.key === nanguangRestroomExterior.key ? nanguangRestroomExterior : undefined);
    const p = outside
      ? {
          x: outside.x,
          z: outside.z,
          yaw: Math.atan2(outside.lookAt.x - outside.x, outside.z - outside.lookAt.z),
        }
      : stop
        ? {
            x: stop.x,
            z: stop.z,
            yaw: Math.atan2(stop.entrance.x - stop.x, stop.z - stop.entrance.z),
          }
        : walkStart(place);
    const arrive = () => {
      if (
        !active() ||
        selected !== place ||
        parking !== approach ||
        selectedCafe !== cafe ||
        selectedWise !== wise ||
        selectedService !== service
      )
        return;
      const frame = arrivalFraming(
        place.key,
        game.firstPerson,
        outside?.pitch ?? stop?.pitch ?? place.pitch,
      );
      if (walk) {
        // Keep the walker facing the timetable. Only the camera needs
        // the side angle that clears the avatar at West Village.
        const view = p.yaw - frame.offset;
        const station = place.kind === "交通";
        if (!game.walkTo(p, station ? p.yaw : view, frame.pitch)) {
          el("birdKind").textContent = "附近没有安全落点，可以改用方向指引";
          return;
        }
        if (station) game.view = view;
      }
      // A reference pin does not mean the visitor reached its host building.
      const target: WalkTarget = outside
        ? { ...outside }
        : stop
          ? { ...stop }
          : walkTarget(place, walk);
      if (selectedWise)
        target.reference = {
          label: selectedWise.access.label,
          hint: selectedWise.access.hint,
          hideStamp: true,
        };
      else if (selectedCafe === yifuCafe)
        target.reference = { ...yifuCafe.arrival, hostKey: yifuCafe.parentKey };
      else if (selectedCafe && !cafeStop)
        target.reference = {
          label:
            place.key === economicsCafeHost
              ? economicsCafeReferenceLabel
              : place.name.replace(/楼$/, "") + "楼外参考点",
          hint: selectedCafe.name + "暂未还原",
          hideStamp: place.key === economicsCafeHost,
        };
      if (approach) target.name = place.name + " · " + approach.label;
      if (place.key === "p394528") {
        // A second walk is opt-in. Arriving at Keli must never redirect
        // someone who's looking around outside or following another trip.
        const market = directoryPlaces.find((entry) => entry.key === "p391225");
        if (market)
          target.next = {
            name: market.name + "（可进店）",
            start: () => follow(walkTarget(market), false),
          };
      }
      if (walk)
        game.stampArrival =
          target.reference || place.noStamp || haiyunWingForKey(place.key) ? undefined : place.key;
      close();
      follow(target, walk);
    };
    if (walk) prepareArrival(p, arrive);
    else arrive();
  }
  el("birdWalk").onclick = () => visit(true);
  el("birdPoint").onclick = () => visit(false);
  el("birdScene").onclick = () => showView(wise ? "?college=wise" : selected?.view);
  el("birdMuseum").onclick = () => showView(selected && museumVisit(selected.key));
  function showView(url?: string) {
    if (!url) return;
    const query = new URLSearchParams(url);
    const key =
      query.get("place") ??
      (query.has("scene")
        ? "scene-" + query.get("scene")
        : query.has("gate")
          ? "gate-" + query.get("gate")
          : "college-" + query.get("college"));
    const place = el("placeStudy") as HTMLSelectElement;
    if (!Array.from(place.options).some((o) => o.value === key)) return;
    close();
    place.value = key;
    el("photos").click();
    for (let i = 1; i < Number(query.get("angle")); i++) el("nextView").click();
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (!active() || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!results.hidden) fold(true);
        else close();
        return;
      }
      if (e.target === search || e.target === filter) return;
      const keys: Record<string, () => void> = {
        ArrowUp: () => view.pan(0, 56),
        ArrowDown: () => view.pan(0, -56),
        ArrowLeft: () => view.pan(56, 0),
        ArrowRight: () => view.pan(-56, 0),
        "+": () => view.zoom(0.87),
        "=": () => view.zoom(0.87),
        "-": () => view.zoom(1.15),
        "/": () => search.focus(),
      };
      if (Object.hasOwn(keys, e.key)) {
        e.preventDefault();
        keys[e.key]!();
      }
    },
    true,
  );

  const markers = new Map<string, HTMLButtonElement>();
  let last = "";
  function refresh() {
    const { x, z, range, yaw, pitch } = view.state;
    // The canvas ResizeObserver can update the projection one frame after
    // the viewport changes. Reproject pins when its aspect catches up.
    const sig = [
      x,
      z,
      range,
      yaw,
      pitch,
      camera.aspect,
      innerWidth,
      innerHeight,
      names,
      selected?.key,
      parking?.placeKey,
    ].join("/");
    if (sig === last) return;
    last = sig;
    el("birdNorth").style.transform = "rotate(" + yaw + "rad)";
    // Project a selected reference boundary on the game terrain.
    const trace = el("birdTrace");
    const outline = area?.outline ?? (selected?.key === eastKey ? eastOutline : undefined);
    trace.toggleAttribute("data-area", !!area);
    if (outline) {
      const poly = outline.map(([x, z]) => {
        const p = scratch.set(x, terrainHeight(x, z) + 0.25, z).project(camera);
        return p.z >= -1 && p.z <= 1
          ? [Math.round(((1 + p.x) * innerWidth) / 2), Math.round(((1 - p.y) * innerHeight) / 2)]
          : undefined;
      });
      if (poly.every(Boolean)) trace.setAttribute("d", "M" + poly.join("L") + "Z");
      else trace.removeAttribute("d");
    } else trace.removeAttribute("d");
    const kept = new Set<string>();
    const bounds: { x: number; y: number; w: number }[] = [];
    if (selected && (parking || selected.access || approaches[selected.name])) {
      // Keep neighbouring roof labels off the entrance and its approach.
      const { x, y, depth } = project(walkStart(selected));
      if (depth >= -1 && depth <= 1) bounds.push({ x, y, w: 58 }, { x, y: y - 55, w: 58 });
    }
    let reverse = false;
    if (comparison) {
      const a = project(comparison.pin),
        b = project(comparison.start);
      arrival.hidden =
        b.depth < -1 || b.depth > 1 || b.x < 0 || b.x > innerWidth || b.y < 0 || b.y > innerHeight;
      offset.removeAttribute("d");
      if (!arrival.hidden) {
        arrival.style.left = b.x + "px";
        arrival.style.top = b.y + "px";
        reverse = b.y < a.y;
        arrival.classList.toggle("above", reverse);
        bounds.push({ x: b.x, y: b.y, w: 52 });
        if (a.depth >= -1 && a.depth <= 1)
          offset.setAttribute("d", "M" + a.x + " " + a.y + "L" + b.x + " " + b.y);
      }
    }
    const mobile = innerWidth < 680;
    const cap = mobile ? 7 : 17;
    for (const p of selected ? [selected, ...ranked] : ranked) {
      if (kept.size === cap) break;
      if (
        (!names && p !== selected) ||
        (area && p === selected) ||
        (p !== selected && p.name.startsWith("AED")) ||
        kept.has(p.key) ||
        (!p.order && range > 680 && p !== selected)
      )
        continue;
      const approach = p === selected ? parking : undefined;
      const pin = p === selected ? comparison?.pin : undefined;
      const { x, y, depth } = project(pin ?? (approach ? walkStart(p) : p));
      if (
        depth > 1 ||
        depth < -1 ||
        x < 18 ||
        x > innerWidth - 18 ||
        y < 23 ||
        y > innerHeight - 15
      )
        continue;
      const name =
        approach?.label ??
        p.displayName ??
        (p.name.replace(/（.*?）/g, "").split("、")[0] || p.name);
      const short = innerHeight <= 540 && name.length > 6 ? name.slice(0, 5) + "…" : name;
      const text = pin ? short + (p.key === "p389912" ? " · 旧址" : " · 校图") : name;
      const w = 7 * text.length + 19;
      if (
        p !== selected &&
        (x < w ||
          x > innerWidth - w - 50 ||
          y < 110 ||
          y > innerHeight - (selected ? 158 : 70) ||
          bounds.some((b) => Math.abs(x - b.x) < w + b.w && Math.abs(y - b.y) < 49))
      )
        continue;
      bounds.push({ x, y, w });
      let tag = markers.get(p.key);
      if (!tag) {
        tag = document.createElement("button");
        tag.onclick = () => choose(p, p === selected ? parking?.aliases[0] : undefined);
        tag.dataset.key = p.key;
        markers.set(p.key, tag);
        labels.append(tag);
      }
      if (tag.textContent !== text) {
        tag.textContent = text;
        tag.title = approach ? p.name + " · " + text : (p.displayName ?? p.name);
      }
      kept.add(p.key);
      tag.classList.toggle("selected", p === selected);
      tag.classList.toggle("below", p === selected && reverse);
      tag.style.left = x + "px";
      tag.style.top = y + "px";
    }
    for (const [key, tag] of markers)
      if (!kept.has(key)) {
        tag.remove();
        markers.delete(key);
      }
  }
  return {
    active,
    focus() {
      return view.state.range <= landscapeRange ? sun.target.position : undefined;
    },
    open(site?: string, category?: string) {
      root.hidden = false;
      last = "";
      search.value = "";
      filter.value = category ?? "";
      favorites = false;
      star("birdStarred", false);
      reset();
      if (category) find();
      if (site) {
        const history = matchingDirectoryHistory(site);
        if (history) showHistory(history);
        else
          choose(
            directoryPlaces.find((p) => p.key === canonicalPlaceKey(site) || p.name === site) ??
              searchPlaces(site, "")[0],
            site,
          );
      }
      if (navigator.maxTouchPoints > 0) el("birdTip").textContent = "拖动平移 · 双指缩放或旋转";
    },
    hide() {
      detail?.(0);
      root.hidden = true;
      if (shifted) camera.clearViewOffset();
      shifted = false;
      fold(true);
      view.reset();
      delete el("viewfinder").dataset.bird;
      camera.far = 2400;
    },
    update() {
      if (
        selected &&
        !comparison &&
        !area &&
        (parking || selected.access || approaches[selected.name])
      )
        clearCard(selected);
      const centre = view.update();
      // Short landscape screens put a card to the left and tools to the
      // right. Offset the field of view, leaving pan and yaw untouched.
      const shift = !!comparison && innerHeight <= 540 && innerWidth > innerHeight;
      if (shift)
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          -innerWidth * 0.135,
          0,
          innerWidth,
          innerHeight,
        );
      else if (shifted) camera.clearViewOffset();
      shifted = shift;
      const extent = Math.min(890, view.state.range * 0.74);
      sunlight(sun, extent);
      sun.target.position.copy(centre);
      sun.position.copy(centre).addScaledVector(sunVector, extent * 3.18);
      detail?.(view.state.range);
      refresh();
    },
  };
}
