// Short generated cues. No clips from the reference film are included.
import type { Mode } from "./places";
export function sound() {
  const context = new AudioContext();
  const out = context.createGain();
  out.gain.value = 0.14;
  out.connect(context.destination);
  const n = (context.sampleRate * 0.26) | 0;
  const noise = context.createBuffer(1, n, context.sampleRate);
  const buffer = noise.getChannelData(0);
  for (let i = 0; i < n; i++) buffer[i] = Math.random() * 2 - 1;
  const engine = context.createOscillator(),
    gain = context.createGain(),
    filter = context.createBiquadFilter();
  engine.type = "triangle";
  filter.frequency.value = 145;
  gain.gain.value = 0;
  engine.connect(filter).connect(gain).connect(out);
  engine.start();
  let phase = 0;
  function step(mode: Mode, d: number, speed: number) {
    phase += Math.abs(d);
    const now = context.currentTime;
    const driving = mode === "car";
    engine.frequency.setTargetAtTime(55 + Math.abs(speed) * 4, now, 0.042);
    gain.gain.setTargetAtTime(driving && speed ? 0.41 : 0, now, 0.06);
    if (driving || mode === "fly" || phase < (mode === "bike" ? 4.8 : 0.94)) return;
    phase = 0;
    const s = context.createBufferSource(),
      g = context.createGain(),
      f = context.createBiquadFilter();
    s.buffer = noise;
    f.frequency.value = mode === "bike" ? 1930 : 440 + Math.random() * 225;
    g.gain.setValueAtTime(mode === "bike" ? 0.08 : 0.38, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    s.connect(f).connect(g).connect(out);
    s.start();
  }
  function bell() {
    const now = context.currentTime;
    for (const frequency of [880, 1320]) {
      const gain = context.createGain(),
        s = context.createOscillator();
      s.frequency.value = frequency;
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.61);
      s.connect(gain).connect(out);
      s.start();
      s.stop(now + 0.65);
    }
  }
  return {
    step,
    bell,
    stop: () => gain.gain.setTargetAtTime(0, context.currentTime, 0.035),
    dispose: () => context.close(),
  };
}
