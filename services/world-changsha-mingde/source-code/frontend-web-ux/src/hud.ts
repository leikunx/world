import { beforeStand, earlyBend, originalPlan, editionQuery, whiteModelURL } from "./edition";
import { nearbyHall, rostrumSurface } from "./hall-plan";
import { courtFloor, gym } from "./gym-plan";
import { interior, indoorTarget } from "./school-walk";
import { places, rad, type Place } from "./site";
import { pathLevel } from "./covered-plan";
import { hallAt } from "./dining-places";
import { icon } from "./icons";
import { culturalPlaceAt, culturalStops } from "./cultural-stops";
import { lakeLocation } from "./lake-location";
import { houseLink, nearby, walkingArea } from "./whereabouts";
import { nearest, type State } from "./navigation";
import { drawPlan } from "./plan";
import { onSite, streetMap } from "./district/extent";
export const el = (id: string) => document.getElementById(id)!;
const tool = (
  id: string,
  name: Parameters<typeof icon>[0],
  label: string,
  key = "",
  caption = "",
) =>
  `<button type="button" id="${id}" title="${label + (key ? "  " + key : "")}" aria-label="${label}">${icon(name)}${caption}</button>`;
// A gallery angle can look across the plaza at a building other than
// the nearest stamp. Preserve that choice while standing at its viewpoint.
export function walkLocation(st: State, arrival?: { place: Place }): Place {
  const school = interior(st);
  if (school) return { ...nearest(st), ...school };
  if (arrival && !st.flying && Math.hypot(st.x - arrival.place.x, st.z - arrival.place.z) < 5)
    return arrival.place;
  if (!onSite(st.x, st.z)) return streetMap()?.here(st.x, st.z) ?? nearest(st);
  if (!st.flying) {
    const { x, z } = st;
    const landmark = culturalPlaceAt(x, z);
    if (landmark) return landmark;
    const lakeside = lakeLocation(x, z);
    if (lakeside) return lakeside;
    const dining = hallAt(x, z);
    if (dining) return dining;
    const hall = nearbyHall(x, z);
    if (hall && hall !== "art") {
      const [name, a, b, w, d] = hall;
      if (Math.abs(x - a) <= w / 2 && Math.abs(z - b) <= d / 2)
        return {
          ...nearest(st),
          id: "inside-" + name,
          name,
          pin: [a, 1, b],
          heading: 0,
          pitch: 0,
        };
    }
    const link = houseLink(x, z);
    if (link) return link;
    if (pathLevel(x, z) !== undefined) return places.find((p) => p.id === "walk")!;
    if (rostrumSurface(x, z) !== undefined)
      return { ...nearest(st), name: "主席台", id: "inside-stand", zone: "west" };
    if (
      courtFloor(x, z) !== undefined ||
      (Math.abs(x - gym.x) < gym.half && z >= gym.start && z <= gym.back)
    )
      return places.find((p) => p.id === "gym")!;
    const location = nearby(x, z);
    if (location) return location;
  }
  return nearest(st);
}
export function hud(
  st: State,
  arrival: { place: Place; area: string } | undefined,
  groundHeight: (x: number, z: number) => number,
) {
  const here = () => walkLocation(st, arrival);
  const top = document.createElement("div");
  top.id = "overlay";
  top.innerHTML = `
  <header>
    <div class="brand" aria-label="明德漫游">
      <button id="where" title="当前位置 · 打开地图" aria-label="查看当前位置"><canvas width="288" height="288" id="mini"></canvas><i aria-hidden="true">N</i></button>
      <div class="here-info">
        <h1 id="place"></h1>
        <div class="details"><small id="district"></small><small id="terrain" title="地面海拔为遥感估计"></small></div>
        <button id="map" aria-label="校园地图" title="校园地图  M">探索进度 <span id="progress"></span></button>
      </div>
    </div>
    <nav aria-label="视图与设置">
      <div id="person">
        <button type="button" id="viewpoint"><strong aria-hidden="true"></strong><span></span><kbd>V</kbd></button>
        ${tool("costume", "shirt", "切换角色", "X")}
        <button type="button" id="skin" hidden><i aria-hidden="true"></i><span></span><kbd>K</kbd></button>
      </div>
      ${tool("help", "help", "操作说明", "?")}
      ${tool("audio", "mute", "游戏音效")}
      ${tool("center", "center", "视角回正", "Home")}
      ${tool("pause", "pause", "暂停", "Pause")}
    </nav>
  </header>
  <a id="credit" href="https://www.openstreetmap.org/copyright" title="© OpenStreetMap contributors · ODbL" target="_blank" rel="noreferrer">© OpenStreetMap</a>
  <div id="markers"></div>
  <div id="ribbon" role="status" aria-live="polite"></div>
  <div id="hint"></div>
  <div id="stick" role="group" aria-label="移动摇杆"><div></div></div>
  ${tool("leap", "jumper", "跳跃", "Space")}
  <footer>
    <div id="elevation">${tool("higher", "arrow", "上升", "E")}${tool("lower", "arrow", "下降", "Q")}</div>
    <div class="travel">
      ${tool("bike", "bicycle", "骑行", "B", "<kbd>B</kbd><span>骑行</span>")}
      ${tool("car", "bus", "驾驶", "E", "<kbd>E</kbd><span>驾驶</span>")}
      ${tool("guide", "route", "自动漫游", "G")}
      ${tool("flight", "cloud", "自由飞行", "F")}
      ${tool("bird", "explore", "校园鸟瞰", "R", "<kbd>R</kbd><span>鸟瞰</span>")}
      ${tool("boost", "sprint", "冲刺", "", "<span>冲刺</span>")}
    </div>
    <div class="wayfinder">
      ${tool("sky", "sun", "切换时间", "L")}
      <a href="/sky-view?mode=sandbox" id="sandbox" aria-label="全景沙盘" title="全景沙盘与建筑白模">${icon("course")}<span id="target"></span><b>沙盘</b></a>
      ${tool("photo", "camera", "拍照", "P")}
    </div>
  </footer>
  <div class="aerial">
    ${tool("back", "walk", "返回地面", "R", "返回地面")}
    <a href="${whiteModelURL}">白模</a><button id="labels">标注</button>
  </div>
  `;
  const wait = document.createElement("div");
  wait.id = "waiting";
  wait.hidden = true;
  wait.className = "glass";
  wait.innerHTML =
    '<span role="status">正在准备场景…</span><button id="cancel-change">取消</button>';
  document.body.append(top, wait);
  const mini = new Plan();
  let toastTimer: number | undefined,
    last = "",
    lastPosition = "",
    lastTarget = "";
  function hint(bird: boolean) {
    el("hint").innerHTML = bird
      ? "<span>拖动旋转</span><span>滚轮缩放</span><span><kbd>Shift</kbd> 平移</span><span><kbd>Home</kbd> 复位</span>"
      : "<span><kbd>W A S D</kbd> 移动</span><span><kbd>Shift</kbd> 加速</span><span><kbd>空格</kbd> 跳跃</span><span>拖动环顾 · 单击锁定</span><span><kbd>M</kbd> 地图</span>";
    el("hint").classList.add("show");
  }
  function dismiss() {
    el("ribbon").classList.remove("show");
  }
  function toast(msg: string) {
    const t = el("ribbon");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(dismiss, 2450);
  }
  let audio: AudioContext | undefined;
  let effects: ((bird: boolean) => void) | undefined;
  const sound = el("audio") as HTMLButtonElement;
  sound.setAttribute("aria-pressed", "false");
  el("boost").setAttribute("aria-pressed", "false");
  sound.onclick = async () => {
    if (sound.disabled) return;
    sound.disabled = true;
    try {
      if (audio) {
        effects = undefined;
        await audio.close();
        audio = undefined;
        toast("音效已关闭");
      } else {
        // Unlock Web Audio in the gesture itself, including on mobile Safari.
        audio = new AudioContext();
        const [mod] = await Promise.all([import("./walk-audio"), audio.resume()]);
        effects = mod.walkAudio(audio, st);
        toast("音效已开启");
      }
    } catch {
      void audio?.close().catch(() => {});
      audio = undefined;
      effects = undefined;
      toast("音效暂不可用");
    } finally {
      sound.setAttribute("aria-pressed", String(!!effects));
      sound.innerHTML = icon(effects ? "sound" : "mute");
      sound.title = effects ? "关闭音效" : "开启音效";
      sound.disabled = false;
    }
  };
  function sync(
    bird: boolean,
    auto?: Place,
    held?: Place,
    turn?: { x: number; z: number; metres: number },
  ) {
    const current = here();
    const school = interior(st);
    const outside = !onSite(st.x, st.z);
    const state = [
      bird,
      st.flying,
      current.id,
      school?.level,
      school?.area,
      st.visited.length,
      st.dusk,
      auto?.id,
      auto?.name,
      held?.id,
      held?.name,
      outside,
    ].join("|");
    effects?.(bird);
    if (last !== state) {
      last = state;
      document.body.classList.toggle("flying", st.flying);
      document.body.classList.toggle("bird", bird);
      document.body.classList.toggle("sunset", st.dusk);
      document.body.classList.toggle("auto", !!auto);
      // Pausing keeps the intended destination and the next turn.
      // Photography and the small map always use the actual position.
      const title = bird ? "明德中学" : (held ?? current).name;
      el("place").textContent = title;
      el("place").title = el("place").textContent!;
      el("place").classList.toggle("long-name", !bird && title.length >= 6);
      (el("sandbox") as HTMLAnchorElement).href =
        "/sky-view?mode=sandbox" + editionQuery + (outside && !bird ? "&view=district" : "");
      el("district").textContent = bird
        ? "校园鸟瞰"
        : outside
          ? "周边街区"
          : auto
            ? "前往 " + auto.name
            : held
              ? "暂停于 " + current.name
              : st.flying
                ? "空中漫游"
                : (school?.area ??
                  walkingArea(
                    current,
                    st.z,
                    current === arrival?.place ? arrival.area : undefined,
                  ));
      if (originalPlan) el("district").textContent = "初版沙盘";
      else if (current.id === "bars" && !auto && !held && !bird && !st.flying)
        el("district").textContent = "校友记忆 · 现状待核";
      else if (beforeStand && st.x < -142 && st.x > -172 && st.z > -145 && st.z < 10)
        el("district").textContent = "西直道 · 2012 年影像";
      else if (earlyBend && st.x < -63 && st.z > -1 && st.z < 61)
        el("district").textContent = "南弯道 · 早期影像";
      el("district").title = el("district").textContent!;
      el("sky").innerHTML = icon(st.dusk ? "dusk" : "sun");
      el("sky").setAttribute("aria-pressed", String(st.dusk));
      el("bird").setAttribute("aria-pressed", String(bird));
      const back = el("back"),
        returnLabel = st.flying ? "返回飞行" : "返回地面";
      back.innerHTML = icon(st.flying ? "fly" : "walk") + returnLabel;
      back.title = returnLabel + "  R";
      back.setAttribute("aria-label", returnLabel);
      el("progress").textContent = st.visited.length + "/" + places.length;
      const guideLabel = outside ? "返回东门" : auto ? "暂停漫游" : held ? "继续漫游" : "自动漫游";
      const compactGuide = outside ? "返校" : auto ? "暂停" : held ? "继续" : "漫游";
      el("guide").innerHTML =
        icon(auto ? "pause" : "route") + "<kbd>G</kbd><span>" + compactGuide + "</span>";
      el("guide").setAttribute("aria-label", guideLabel);
      el("guide").title = guideLabel + "  G";
      el("flight").innerHTML =
        icon(st.flying ? "walk" : "cloud") +
        "<kbd>F</kbd><span>" +
        (st.flying ? "降落" : "飞行") +
        "</span>";
      el("flight").setAttribute("aria-label", st.flying ? "降落" : "自由飞行");
      el("flight").title = (st.flying ? "降落" : "自由飞行") + "  F";
      hint(bird);
    }
    const pose = [Math.round(st.x), Math.round(st.z), Math.round(st.yaw / rad), bird].join(".");
    if (lastPosition !== pose) {
      lastPosition = pose;
      mini.draw(st, bird);
    }
    const elevation =
      bird || outside
        ? ""
        : school
          ? school.level + " 层"
          : "地面约 " + Math.round(groundHeight(st.x, st.z)) + " m";
    if (el("terrain").textContent !== elevation) {
      el("terrain").textContent = elevation;
      el("terrain").toggleAttribute("data-level", !!school && !bird);
      el("terrain").title = school ? "当前楼层" : "地面海拔为遥感估计";
    }
    const destination = auto ?? held ?? current;
    const point = !auto && !held && school ? indoorTarget(st, school) : undefined;
    const title = point?.title ?? destination.name;
    const dx = (turn?.x ?? point?.x ?? destination.pin[0]) - st.x,
      dz = (turn?.z ?? point?.z ?? destination.pin[2]) - st.z;
    const metres = Math.round(turn?.metres ?? Math.hypot(dx, dz));
    const bearing = Math.round((Math.atan2(dx, -dz) - st.yaw) / rad);
    const target = [bird, destination.id, title, metres, bearing].join(".");
    if (lastTarget !== target) {
      lastTarget = target;
      el("target").textContent = bird ? "全景" : title + " · " + metres + " m";
      el("sandbox").style.setProperty("--direction", metres < 1 ? "0deg" : bearing + "deg");
    }
  }
  function arrive(place: Place) {
    const extra =
      culturalStops.some((s) => s.id === place.id) ||
      place.id.startsWith("trail-") ||
      place.id.startsWith("hall-") ||
      place.id === "gym" ||
      place.id === "terrace" ||
      place.id === "basketball" ||
      place.id === "gym-court" ||
      place.id.endsWith("-dining");
    arrival = extra ? { place, area: walkingArea(place, st.z) } : undefined;
  }
  return { sync, toast, dismiss, hint, here, arrive };
}
class Plan {
  bg = document.createElement("canvas");
  ctx = (el("mini") as HTMLCanvasElement).getContext("2d")!;
  constructor() {
    this.bg.width = this.bg.height = 800;
    drawPlan(this.bg.getContext("2d")!, 2);
  }
  draw(s: State, bird: boolean) {
    const p = this.ctx;
    p.setTransform(4 / 3, 0, 0, 4 / 3, 0, 0);
    if (bird) {
      p.drawImage(this.bg, 0, 0, 216, 216);
      return;
    }
    p.fillStyle = "#e8e4d8";
    p.fillRect(0, 0, 216, 216);
    const map = streetMap();
    if (map && !onSite(s.x, s.z)) {
      p.save();
      p.translate(108, 108);
      p.scale(0.79, 0.79);
      p.translate(-s.x, -s.z);
      map.paint(p);
      p.drawImage(this.bg, -200, -200, 400, 400);
      p.restore();
    } else p.drawImage(this.bg, 108 - 400 - s.x * 2, 108 - 400 - s.z * 2);
    p.save();
    p.translate(108, 108);
    p.rotate(s.yaw);
    p.fillStyle = "#782d2436";
    p.beginPath();
    p.moveTo(0, 0);
    p.arc(0, 0, 72, -2.15, -1.0);
    p.fill();
    p.lineWidth = 4;
    p.strokeStyle = "#ffffff";
    p.fillStyle = "#ad3925";
    p.beginPath();
    p.moveTo(0, -23);
    p.lineTo(16, 17);
    p.lineTo(0, 11);
    p.lineTo(-16, 17);
    p.closePath();
    p.fill();
    p.stroke();
    p.restore();
  }
}
