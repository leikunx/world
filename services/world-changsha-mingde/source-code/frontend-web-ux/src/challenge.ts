import type { State } from "./navigation";
import { icon } from "./icons";
import "./challenge.css";

// In order from Shuxiang Road. The third marker takes the player north of
// the raised plinth so that both approaches to the book stay on open paving.
export const course = [
  { name: "穿过东门", x: 151, z: -34, radius: 4 },
  { name: "广场校徽", x: 117, z: -34, radius: 5.5 },
  { name: "书形雕塑北侧", x: 97, z: -40.5, radius: 3.4 },
  { name: "钟楼拱门", x: 79, z: -34, radius: 3.2 },
] as const;
export const limit = 45_000;
const key = "world-changsha-mingde.east-run.v1";
type Point = Pick<State, "x" | "z" | "rise" | "altitude" | "flying">;
type Phase = "idle" | "running" | "paused" | "timeout" | "won";
type Store = Pick<Storage, "getItem" | "setItem">;
const seconds = (ms: number) => (ms / 1000).toFixed(2);

// The clock is independent of locomotion and the number of WebGL frames.
// Timestamps and elapsed times use milliseconds, records use 10 ms precision.
export function eastRun(store?: Store) {
  let phase: Phase = "idle";
  let passed = 0,
    elapsed = 0,
    last = 0,
    best = 0,
    record = false;
  function read() {
    try {
      const n = Number(store?.getItem(key));
      if (Number.isSafeInteger(n) && n > 0 && n <= limit && n % 10 === 0)
        best = best ? Math.min(n, best) : n;
    } catch {
      /* Keep this session's score when browser storage is blocked. */
    }
  }
  function stop() {
    phase = "idle";
    passed = elapsed = 0;
    record = false;
  }
  function start(now: number) {
    stop();
    read();
    phase = "running";
    last = now;
  }
  function step(st: Point, onFoot: boolean, interactive: boolean, now: number) {
    if (phase === "idle") return;
    if (!onFoot || st.flying || st.altitude > 0 || st.rise > 0) return stop();
    if (phase === "won" || phase === "timeout") return;
    if (phase === "running") elapsed += Math.max(0, now - last);
    last = now;
    if (elapsed >= limit) {
      elapsed = limit;
      phase = "timeout";
      return;
    }
    phase = interactive ? "running" : "paused";
    if (!interactive) return;
    const target = course[passed]!;
    if (Math.hypot(st.x - target.x, st.z - target.z) > target.radius) return;
    passed++;
    if (passed !== course.length) return;
    phase = "won";
    elapsed = Math.max(10, Math.round(elapsed / 10) * 10);
    read();
    if (best && best <= elapsed) return;
    record = true;
    best = elapsed;
    try {
      store?.setItem(key, String(best));
    } catch {
      /* Session best remains visible. */
    }
  }
  return {
    start,
    step,
    stop,
    get phase() {
      return phase;
    },
    get passed() {
      return passed;
    },
    get elapsed() {
      return elapsed;
    },
    get best() {
      return best;
    },
    get record() {
      return record;
    },
  };
}

function direction(angle: number) {
  const amount = Math.abs(angle);
  if (amount < 0.16) return "正前方";
  if (amount > 2.75) return "回头";
  return (angle < 0 ? "左" : "右") + (amount > 1.96 ? "后方" : amount > 0.96 ? "侧" : "前方");
}

export function challenge(st: State, toast: (s: string) => void, returnToGate: () => void) {
  let store: Store | undefined;
  try {
    store = window.localStorage;
  } catch {
    /* Private browsing. */
  }
  const race = eastRun(store);
  const bar = document.createElement("section");
  bar.id = "east-run";
  bar.hidden = true;
  bar.setAttribute("aria-label", "东门计时跑");
  bar.innerHTML = `
    <div class="run-heading"></div>
    <div class="run-goal">
      <strong role="status"></strong>
      <div class="run-note"></div>
      <div class="run-meter" aria-hidden="true">${course.map(() => "<i></i>").join("")}</div>
    </div>
    <div class="run-count" role="timer" aria-label="剩余时间">
      <b></b><span>秒</span><small></small>
    </div>
    <button id="east-run-retry" type="button" hidden>再跑一次</button>
    <button id="east-run-exit" type="button">${icon("close")}</button>`;
  document.getElementById("overlay")!.append(bar);
  const heading = bar.querySelector<HTMLElement>(".run-heading")!;
  const title = bar.querySelector("strong")!;
  const note = bar.querySelector(".run-note")!;
  const count = bar.querySelector<HTMLElement>(".run-count")!;
  const clock = count.querySelector("b")!;
  const pb = count.querySelector("small")!;
  const meter = bar.querySelector<HTMLElement>(".run-meter")!;
  const stages = [...meter.querySelectorAll("i")];
  const close = bar.querySelector<HTMLButtonElement>("#east-run-exit")!;
  const retry = bar.querySelector<HTMLButtonElement>("#east-run-retry")!;
  let timer: number | undefined;
  function set(el: Element, s: string) {
    if (el.textContent !== s) el.textContent = s;
  }
  function render() {
    const phase = race.phase;
    const running = phase === "running";
    const done = phase === "won" || phase === "timeout";
    if (!running && timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    if (phase === "idle") {
      bar.hidden = true;
      bar.dataset.phase = phase;
      return;
    }
    bar.hidden = false;
    if (phase !== bar.dataset.phase || Number(bar.dataset.passed) !== race.passed) {
      bar.dataset.phase = phase;
      bar.dataset.passed = String(race.passed);
      heading.innerHTML = icon(
        phase === "won"
          ? "check"
          : phase === "timeout"
            ? "timer"
            : phase === "paused"
              ? "pause"
              : "course",
      );
      set(
        title,
        phase === "won"
          ? (race.record ? "新纪录" : "已到达") + " · " + seconds(race.elapsed) + " 秒"
          : phase === "timeout"
            ? "时间到 · " + race.passed + "/" + course.length
            : phase === "paused"
              ? "计时暂停"
              : race.passed + 1 + "/" + course.length + "　" + course[race.passed]!.name,
      );
      retry.hidden = !done;
      count.hidden = done;
      set(retry, phase === "won" ? "再跑一次" : "重试");
      close.setAttribute("aria-label", done ? "关闭成绩" : "退出计时跑");
      close.title = done ? "关闭成绩" : "退出计时跑  Y";
      for (const [i, stage] of stages.entries())
        stage.className = i < race.passed ? "passed" : !done && i === race.passed ? "next" : "";
      set(pb, race.best ? "最佳 " + seconds(race.best) : "东门计时跑");
      if (done)
        set(
          note,
          race.record
            ? "已通过全部检查点"
            : race.best
              ? "个人最佳 " + seconds(race.best) + " 秒"
              : "再试一次，限时 45 秒",
        );
    }
    if (done) return;
    const target = course[race.passed]!;
    const dx = target.x - st.x,
      dz = target.z - st.z;
    const turn = Math.atan2(dx, -dz) - st.yaw;
    const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (running) {
      const arrow = heading.querySelector("svg")!;
      const rotation = "rotate(" + angle.toFixed(3) + "rad)";
      if (arrow.style.transform !== rotation) arrow.style.transform = rotation;
    }
    set(
      note,
      running ? direction(angle) + " · " + Math.ceil(Math.hypot(dx, dz)) + " 米" : target.name,
    );
    set(clock, (Math.ceil((limit - race.elapsed) / 100) / 10).toFixed(1));
    count.classList.toggle("urgent", race.elapsed >= limit - 10000);
    // Keep the countdown running when the camera sleeps. This only changes
    // text in the overlay and never requests another scene render.
    if (running && timer === undefined)
      timer = window.setTimeout(() => {
        timer = undefined;
        update(true, !document.hidden);
      }, 100);
  }
  function update(onFoot: boolean, interactive: boolean) {
    if (race.phase === "idle") return;
    const previous = race.phase;
    race.step(st, onFoot, interactive, performance.now());
    render();
    if (bar.hidden && (previous === "running" || previous === "paused")) toast("已退出东门计时跑");
  }
  function dismiss() {
    race.stop();
    render();
  }
  function open() {
    if (race.phase === "running" || race.phase === "paused") {
      dismiss();
      toast("已退出东门计时跑");
      return;
    }
    returnToGate();
    race.start(performance.now());
    render();
  }
  retry.onclick = open;
  close.onclick = dismiss;
  return { open, update };
}
