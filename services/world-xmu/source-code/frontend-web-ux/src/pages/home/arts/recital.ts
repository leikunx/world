import type { Scene } from "three";
import type { Input } from "../hud";
import type { GameAudio } from "../sound";
import { seatedEye } from "../follow-camera";
import { chairRows, hallAt, nearestChair, type Chair } from "./chair-plan";
import { setOccupied } from "./chair-cushion";
import { Orchestra, works } from "./orchestra";
import "./recital.css";

const sections = {
  left: "左区",
  right: "右区",
  centre: "中区",
  "gallery-left": "左边廊",
  "gallery-right": "右边廊",
};
const rowName = (c: Chair) =>
  c.hall === "small"
    ? "小厅 " + c.row + " 排"
    : sections[c.section] + (c.section.startsWith("gallery") ? "" : " " + c.row + " 排");
const seatName = (c: Chair) => rowName(c) + " " + c.number + " 座";
const clock = (t: number) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
type Panel = "seats" | "music" | "closed";

export function recital(input: Input, scene: Scene, sound: GameAudio) {
  const game = input.g;
  const hud = document.getElementById("hud")!;
  const sit = document.createElement("button");
  sit.id = "sit";
  sit.hidden = true;
  sit.setAttribute("aria-keyshortcuts", "E");
  sit.innerHTML = "<kbd>E</kbd><span>就座<small></small></span>";
  const preview = sit.querySelector("small")!;
  let offered: Chair | undefined;
  document.getElementById("actions")!.prepend(sit);
  const bar = document.createElement("section");
  bar.id = "recital";
  bar.setAttribute("aria-label", "音乐厅观演");
  bar.hidden = true;
  bar.innerHTML = `
    <div class="recital-head">
      <strong id="chairName" aria-live="polite"></strong>
      <button id="pickSeat" aria-controls="seatPicker">换座</button>
      <button id="pickWork" aria-controls="programme">曲目</button>
      <button id="stand" aria-keyshortcuts="E" title="起身离座 (E)">起身</button>
    </div>
    <div id="seatPicker" hidden>
      <select id="seatRow" aria-label="区域与排数"></select>
      <div id="seatNumbers" role="group" aria-label="选择座号"></div>
    </div>
    <div id="programme">
      <div id="movements"></div>
      <div class="recital-credit"><span>选曲后自动开启音效</span><span>录音 · Musopen.org</span></div>
    </div>
    <div id="listening" hidden>
      <button id="playPause"></button>
      <div class="now"><span id="nowPlaying" role="status"></span><progress id="workProgress" aria-label="播放进度" max="1" value="0"></progress></div>
      <span id="workTime"></span>
    </div>`;
  hud.append(bar);
  const get = (id: string) => bar.querySelector<HTMLElement>("#" + id)!;
  const seatRow = get("seatRow") as HTMLSelectElement;
  const progress = get("workProgress") as HTMLProgressElement;
  const play = get("playPause");
  const orchestra = new Orchestra(sound, update);
  let chair: Chair | undefined;
  let mode: Panel = "closed";
  const buttons = works.map((work, i) => {
    const b = document.createElement("button");
    b.dataset.work = work.id;
    b.setAttribute("aria-keyshortcuts", String(i + 1));
    b.innerHTML = `<span><b>${work.composer}</b><time>${work.time}</time></span><strong>${work.title}</strong><small>${work.movement}</small>`;
    b.onclick = () => choose(i);
    get("movements").append(b);
    return b;
  });
  function update() {
    const { work, state } = orchestra;
    get("listening").hidden = !work;
    bar.dataset.playback = work ? state : "idle";
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(work === works[i])));
    if (!work) return;
    const name = work.composer + " · " + work.title;
    const messages = {
      loading: "正在载入 · " + work.composer,
      playing: name,
      paused: "已暂停 · " + name,
      muted: "音效已关 · " + name,
      ended: "演奏结束 · " + work.composer,
      retry: "音乐暂不可用，请重试",
    };
    const label = messages[state];
    if (get("nowPlaying").textContent !== label) get("nowPlaying").textContent = label;
    const action = {
      loading: "取消",
      playing: "暂停",
      paused: "继续",
      muted: "继续",
      ended: "重播",
      retry: "重试",
    }[state];
    if (play.textContent !== action) play.textContent = action;
    const t = orchestra.position;
    get("workTime").textContent = clock(t) + " / " + work.time;
    progress.value = orchestra.duration ? Math.min(1, t / orchestra.duration) : 0;
  }
  function panel(next: Panel) {
    mode = next;
    bar.dataset.panel = mode;
    get("programme").hidden = mode !== "music";
    get("seatPicker").hidden = mode !== "seats";
    get("pickWork").setAttribute("aria-expanded", String(mode === "music"));
    get("pickSeat").setAttribute("aria-expanded", String(mode === "seats"));
    if (mode === "seats" && chair) {
      const rows = chairRows.filter((r) => r.seats[0]!.hall === chair!.hall);
      seatRow.replaceChildren(...rows.map((r) => new Option(rowName(r.seats[0]!), r.seats[0]!.id)));
      seatRow.selectedIndex = rows.findIndex((r) => r.seats.includes(chair!));
      drawSeats();
    }
  }
  function drawSeats() {
    const row = chairRows.find((r) => r.seats[0]!.id === seatRow.value)!;
    get("seatNumbers").replaceChildren(
      ...row.seats.map((c) => {
        const b = document.createElement("button");
        b.textContent = String(c.number);
        b.setAttribute("aria-pressed", String(c === chair));
        b.setAttribute("aria-label", rowName(c) + " " + c.number + " 座");
        b.dataset.chair = c.id;
        b.onclick = () => {
          occupy(c);
          panel(orchestra.work ? "closed" : "music");
          get("pickSeat").focus({ preventScroll: true });
        };
        return b;
      }),
    );
  }
  function choose(i: number) {
    if (!chair) return;
    panel("closed");
    orchestra.play(works[i]!);
    play.focus({ preventScroll: true });
  }
  function toggle() {
    if (orchestra.playing) orchestra.stop();
    else if (orchestra.work) orchestra.play();
  }
  function occupy(c: Chair) {
    const dx = c.target.x - c.x,
      dz = c.target.z - c.z;
    game.occupy(
      { ...c, rememberWalkingView: true },
      Math.atan2(dx, -dz),
      Math.atan2(c.y + seatedEye - c.target.y, Math.hypot(dx, dz)),
    );
    chair = c;
    setOccupied(scene, c);
    get("chairName").textContent = seatName(c);
    bar.dataset.chair = c.id;
  }
  function available() {
    const { x, z } = game.player;
    if (
      !game.walkingOnGround ||
      input.trials?.active ||
      input.ride?.active ||
      game.underground ||
      x < 475 ||
      x > 522 ||
      z < 346 ||
      z > 424
    )
      return;
    return hallAt(x, game.height, z);
  }
  function enter() {
    const hall = available();
    if (!hall || document.querySelector("dialog[open]")) return false;
    const { x, z } = game.player;
    input.releaseMouse();
    input.clearInput();
    if (input.navigation) input.navigation.following = false;
    document.getElementById("notice")!.hidden = true;
    document.getElementById("compact")!.hidden = true;
    occupy(nearestChair(hall, x, game.height, z));
    sit.hidden = true;
    hud.classList.add("seated");
    bar.hidden = false;
    panel("music");
    update();
    return true;
  }
  function leave() {
    if (!chair) return;
    orchestra.clear();
    setOccupied(scene);
    chair = undefined;
    game.standUp();
    input.clearInput();
    bar.hidden = true;
    delete bar.dataset.chair;
    hud.classList.remove("seated");
    refresh();
  }
  function refresh() {
    if (chair && !game.seated) leave();
    const hall = available();
    const hidden = !hall;
    if (sit.hidden !== hidden) sit.hidden = hidden;
    if (hall) {
      const { x, z } = game.player;
      const next = nearestChair(hall, x, game.height, z);
      if (offered !== next) {
        offered = next;
        preview.textContent = seatName(next);
        sit.title = "就座 · " + seatName(next) + " (E)";
      }
    }
  }
  function key(e: KeyboardEvent) {
    if (e.target instanceof HTMLSelectElement && !["KeyE", "Escape"].includes(e.code)) return;
    if (e.code === "Escape" || e.code === "KeyE") {
      e.preventDefault();
      if (!e.repeat) leave();
      return;
    }
    if (e.code === "KeyM") {
      if (!e.repeat) {
        leave();
        input.openMap();
      }
      return;
    }
    if (e.code === "KeyC" && chair) occupy(chair);
    if (e.repeat) return;
    if (e.code === "KeyS") panel(mode === "seats" ? "closed" : "seats");
    if (e.code === "KeyP") panel(mode === "music" ? "closed" : "music");
    if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      toggle();
    }
    if (/^Digit[1-3]$/.test(e.code)) choose(Number(e.code.slice(-1)) - 1);
  }
  seatRow.onchange = drawSeats;
  get("pickSeat").onclick = () => panel(mode === "seats" ? "closed" : "seats");
  get("pickWork").onclick = () => panel(mode === "music" ? "closed" : "music");
  get("stand").onclick = leave;
  play.onclick = toggle;
  sit.onclick = enter;
  refresh();
  return {
    refresh,
    enter,
    leave,
    key,
    pause: () => {
      if (orchestra.playing) orchestra.stop();
    },
  };
}
