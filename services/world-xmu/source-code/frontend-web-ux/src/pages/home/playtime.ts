import type { PlaySnapshot } from "../../shared/telemetry";

const idle = 120_000;
const expiry = 30 * 60_000;
const key = "lx-play-v1";

function restore() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (
      saved &&
      typeof saved.session === "string" &&
      /^[a-f0-9-]{36}$/.test(saved.session) &&
      Number.isSafeInteger(saved.elapsed) &&
      saved.elapsed >= 0 &&
      Number.isSafeInteger(saved.seen) &&
      saved.seen <= Date.now() &&
      Date.now() - saved.seen < expiry
    )
      return {
        session: saved.session as string,
        elapsed: Number(saved.elapsed),
        seen: Number(saved.seen),
      };
  } catch {
    /* Storage may be disabled. */
  }
  return { session: crypto.randomUUID(), elapsed: 0, seen: Date.now() };
}

// Deadlines are absolute in active time, so late timers never create catch-up
// bursts. Spread longer checkpoints a little without moving the hour boundary.
function deadline(elapsed: number) {
  const step = elapsed < 1_800_000 ? 300_000 : 600_000;
  const target =
    [10_000, 30_000, 60_000, idle].find((ms) => ms > elapsed) ??
    (Math.floor(elapsed / step) + 1) * step;
  return target <= idle || target % 3_600_000 === 0 ? target : target + Math.random() * 3000;
}

export function playtime(
  report: (event: PlaySnapshot) => void,
  moving: () => boolean,
  playableAt: number,
) {
  let { session, elapsed, seen } = restore();
  let due = deadline(elapsed);
  let enabled = false;
  let started = false;
  let inactive = false;
  let first = true;
  let last = playableAt;
  let activity = playableAt;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastFlush = -Infinity;
  let lastStop = -Infinity;
  let lastHidden = -Infinity;

  function save() {
    try {
      sessionStorage.setItem(key, JSON.stringify({ session, elapsed: Math.floor(elapsed), seen }));
    } catch {
      /* The in-memory session still works. */
    }
  }
  function emit(state: PlaySnapshot["state"]) {
    report({ session, seconds: Math.floor(elapsed / 1000), state, time: Date.now() });
    lastFlush = performance.now();
    save();
  }
  function count(now: number) {
    if (moving()) activity = now;
    const until = Math.min(now, activity + idle);
    elapsed += Math.max(0, until - last);
    last = now;
    inactive = now >= activity + idle;
    seen = Date.now() - Math.round(inactive ? now - activity : 0);
  }
  function schedule() {
    // Only sample ongoing journeys near the idle cutoff. No per-frame writes.
    const remaining = Math.min(due - elapsed, activity + idle - last);
    timer = setTimeout(tick, Math.max(1, Math.ceil(remaining - (performance.now() - last))));
  }
  function tick() {
    timer = undefined;
    count(performance.now());
    const checkpoint = elapsed >= due;
    if (checkpoint) due = deadline(elapsed);
    if (inactive) emit("idle");
    else {
      if (checkpoint) emit("playing");
      schedule();
    }
  }
  function resume(now: number) {
    if (Date.now() - seen >= expiry) {
      session = crypto.randomUUID();
      elapsed = 0;
      due = deadline(0);
      started = false;
    }
    inactive = false;
    last = activity = now;
    seen = Date.now();
    if (!started) {
      started = true;
      emit("start");
    }
    schedule();
  }
  return {
    sync(playing: boolean, hidden: boolean) {
      const now = first && playing ? playableAt : performance.now();
      first = false;
      if (playing === enabled) return;
      enabled = playing;
      if (playing) {
        if (!inactive || moving()) resume(now);
      } else if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
        count(now);
        if (elapsed >= due) due = deadline(elapsed);
        // Coalesce visibilitychange + pagehide and rapid dialog toggles.
        if (now - (hidden ? lastHidden : lastStop) >= 10_000 && now - lastFlush >= 1000) {
          if (hidden) lastHidden = now;
          lastStop = now;
          emit(hidden ? "hidden" : "paused");
        } else save();
      }
    },
    input() {
      if (!enabled) return;
      const now = performance.now();
      // An input can arrive before an overdue timer after the device slept.
      if (timer !== undefined && now > activity + idle && !moving()) {
        clearTimeout(timer);
        tick();
      }
      if (timer === undefined) resume(now);
      else activity = now;
    },
  };
}
