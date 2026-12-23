// Some display callbacks arrive about 2 ms before their nominal refresh.
// Follow this small clock drift gradually. Keep the fractional remainder on
// other refresh rates (e.g. 60 fps on 75 Hz), but never replay missed frames.
export function nextFrameTime(now: number, due: number, rate: 30 | 60) {
  const tolerance = 2.5;
  const offset = now - due;
  if (offset < -tolerance) return;
  const interval = 1000 / rate;
  if (!due || offset >= interval) return now + interval;
  if (Math.abs(offset) <= tolerance) due += offset / 32;
  return due + interval;
}

// Orbit events, resize and texture completion can all change the same frame.
// Fold them into the next tour or player update, or paint once at rest.
export class SceneFrames {
  private pending?: number;
  private step?: FrameRequestCallback;
  private dirty = false;
  private due = 0;
  private rate: 30 | 60 = 30;
  private away = false;
  private contextLost = false;
  private lastMotion = -Infinity;
  private restore?: number;

  constructor(private readonly render: () => void) {
    window.addEventListener("pagehide", () => {
      this.away = true;
      this.cancel();
    });
    window.addEventListener("pageshow", () => {
      if (!this.away) return;
      this.away = false;
      this.request();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.cancel();
      else this.request();
    });
  }

  // Context restoration and tab visibility are independent. If either is
  // still suspended, the other event must not start a loop in the background.
  setContextLost(lost: boolean) {
    this.contextLost = lost;
    if (lost) this.cancel();
    else this.request();
  }
  get visible() {
    return !this.away && !document.hidden && !this.contextLost;
  }
  get animating() {
    return this.step !== undefined;
  }
  // Step callbacks consume the pending step before they draw. Track
  // visible motion separately so the current draw gets the right budget.
  get moving() {
    return this.restore !== undefined;
  }
  motion() {
    this.lastMotion = performance.now();
    this.restore ??= window.setTimeout(this.settle, 165);
  }
  private readonly settle = () => {
    const remaining = this.lastMotion + 160 - performance.now();
    if (remaining > 0) {
      this.restore = window.setTimeout(this.settle, Math.ceil(remaining));
      return;
    }
    this.restore = undefined;
    this.request();
  };
  private schedule() {
    if (this.visible) this.pending ??= requestAnimationFrame(this.frame);
  }
  readonly request = () => {
    this.dirty = true;
    this.schedule();
  };
  animate(step: FrameRequestCallback, rate: 30 | 60) {
    this.step = step;
    this.rate = rate;
    this.schedule();
  }
  cancel() {
    if (this.restore !== undefined) clearTimeout(this.restore);
    this.restore = undefined;
    if (this.pending !== undefined) cancelAnimationFrame(this.pending);
    this.pending = this.step = undefined;
    this.due = 0;
    this.rate = 30;
    if (this.dirty) this.schedule();
  }

  // The first view and discrete jumps are synchronous. Consume any orbit
  // change already queued by controls.update() for this same camera.
  readonly draw = () => {
    this.dirty = false;
    if (this.pending !== undefined && !this.step) {
      cancelAnimationFrame(this.pending);
      this.pending = undefined;
    }
    if (this.visible) this.render();
  };
  private readonly frame = (now: number) => {
    this.pending = undefined;
    if (!this.visible) return;
    const next = nextFrameTime(now, this.due, this.rate);
    if (next === undefined) {
      this.schedule();
      return;
    }
    this.due = next;
    const step = this.step;
    this.step = undefined;
    step?.(now);
    if (this.dirty) this.draw();
  };
}
