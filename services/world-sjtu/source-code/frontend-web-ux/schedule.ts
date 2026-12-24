export function scheduler() {
  let frame = 0,
    last = 0,
    settle = 0,
    motion = false;
  let handler: ((dt: number, moving: boolean) => boolean) | null = null;
  let blocked = false;
  function draw(ms: number) {
    frame = 0;
    if (document.hidden || !handler || blocked) return;
    const dt = last ? Math.min(0.067, (ms - last) * 0.001) : 0;
    last = ms;
    const again = handler(Math.max(dt, 0), motion);
    if (again) {
      motion = true;
      clearTimeout(settle);
      wake();
    } else {
      last = 0;
      if (motion) {
        clearTimeout(settle);
        settle = window.setTimeout(() => {
          motion = false;
          wake();
        }, 115);
      }
    }
  }
  function wake() {
    if (!frame && !document.hidden && !blocked && handler) frame = requestAnimationFrame(draw);
  }
  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(settle);
    last = frame = 0;
    motion = false;
  }
  function resume() {
    stop();
    wake();
  }
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", resume);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : resume()));
  window.addEventListener("resize", resume);
  window.addEventListener("orientationchange", resume);
  document.addEventListener("fullscreenchange", resume);
  return {
    wake,
    stop,
    bind(fn: typeof handler) {
      handler = fn;
      wake();
    },
    moving() {
      motion = true;
      wake();
    },
    pause(v: boolean) {
      blocked = v;
      if (v) stop();
      else resume();
    },
  };
}
export type Scheduler = ReturnType<typeof scheduler>;
