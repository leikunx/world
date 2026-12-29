import { FrameQueue } from "@libraries/campus-ui/frames";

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

export class SceneFrames extends FrameQueue {
  private contextLost = false;
  private lastMotion = -Infinity;
  private restore?: number;

  constructor(render: () => void) {
    super(render, { next: nextFrameTime, resetAfterDirectDraw: false });
  }

  // Context restoration and tab visibility are independent. If either is
  // still suspended, the other event must not start a loop in the background.
  setContextLost(lost: boolean) {
    this.contextLost = lost;
    if (lost) this.cancel();
    else this.request();
  }
  override get visible() {
    return super.visible && !this.contextLost;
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
  override cancel() {
    if (this.restore !== undefined) clearTimeout(this.restore);
    this.restore = undefined;
    super.cancel();
  }
}
