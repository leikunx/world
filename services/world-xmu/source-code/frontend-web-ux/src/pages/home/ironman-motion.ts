// The clock is measured in frames of the 24 Hz reference, never browser frames.
export const shellMaterials = new Set(["Main", "Accent", "Trim", "Emitter", "Ceramic", "Carbon"]);
export const armorFps = 24;
export const gestureStart = 17;
export const shellEnd = 72;
export const suitDuration = (shellEnd - gestureStart) / armorFps;
export const returnDuration = 26 / armorFps;

export function touchWeight(frame: number) {
  const rise = Math.min(1, Math.max(0, (frame - gestureStart) / 7));
  const fall = Math.min(1, Math.max(0, (36 - frame) / 9));
  const t = rise * fall;
  return t * t * (3 - 2 * t);
}

export function suitClock() {
  let frame = gestureStart;
  let forward = false;
  let initialized = false;
  return {
    get frame() {
      return frame;
    },
    get forward() {
      return forward;
    },
    get changing() {
      return forward ? frame < shellEnd : frame > gestureStart;
    },
    set(plated: boolean, snap = false) {
      forward = plated;
      if (!initialized || snap) frame = plated ? shellEnd : gestureStart;
      initialized = true;
    },
    advance(dt: number) {
      if (forward) frame = Math.min(shellEnd, frame + dt * armorFps);
      else
        frame = Math.max(gestureStart, frame - (dt * (shellEnd - gestureStart)) / returnDuration);
      return frame;
    },
  };
}
