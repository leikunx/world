// Entirely synthesized and opt-in. The AudioContext starts within the
// button gesture, and no oscillators or timeouts run while at rest.
export function createSound(ctx: AudioContext) {
  const voices = new Set<OscillatorNode>();
  let idle = 0;
  let sleeping = false;
  function pause() {
    clearTimeout(idle);
    for (const osc of voices) {
      osc.onended = null;
      osc.disconnect();
      osc.stop();
    }
    voices.clear();
    if (sleeping || ctx.state === "closed") return;
    sleeping = true;
    void ctx.suspend().catch(() => {});
  }
  function note(pitch: number, length: number, volume: number, delay = 0) {
    if (document.hidden || ctx.state === "closed") return;
    clearTimeout(idle);
    // Schedule against the suspended clock so the first note is not lost.
    // A request to suspend can still be pending when the next input arrives.
    if (sleeping || ctx.state !== "running") void ctx.resume().catch(() => {});
    sleeping = false;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      start = ctx.currentTime + delay;
    osc.type = "sine";
    osc.frequency.setValueAtTime(pitch, start);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.81, start + length);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain);
    gain.connect(ctx.destination);
    voices.add(osc);
    osc.onended = () => {
      voices.delete(osc);
      // Bridge normal footfalls, then stop the Web Audio render thread.
      if (!voices.size) idle = window.setTimeout(pause, 500);
    };
    osc.start(start);
    osc.stop(start + length);
  }
  return {
    pause,
    bell() {
      note(848, 0.28, 0.076);
      note(1256, 0.38, 0.043, 0.085);
    },
    step(ride: boolean) {
      note(ride ? 284 : 112, 0.095, 0.032);
    },
    jump() {
      note(450, 0.14, 0.044);
    },
    capture() {
      note(1300, 0.09, 0.075);
      note(620, 0.084, 0.05, 0.065);
    },
  };
}
