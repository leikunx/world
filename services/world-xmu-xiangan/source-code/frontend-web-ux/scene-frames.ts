import { FrameQueue } from "@libraries/campus-ui/frames";

function nextFrameTime(now: number, due: number, rate: 30 | 60) {
  if (now + 1 < due) return;
  const interval = 1000 / rate;
  return (now - due < interval / 2 ? due : now) + interval;
}

export class SceneFrames extends FrameQueue {
  constructor(render: () => void) {
    super(render, { next: nextFrameTime, resetAfterDirectDraw: true });
  }
}
