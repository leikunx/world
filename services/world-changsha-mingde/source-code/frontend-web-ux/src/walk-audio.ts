import type { State } from "./navigation";

// Procedural, local sounds. No external samples, continuous loops or microphone.
export function walkAudio(ctx: AudioContext, st: State) {
  const steps = ctx.createBuffer(1, Math.round(0.105 * ctx.sampleRate), ctx.sampleRate);
  const samples = steps.getChannelData(0);
  let low = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / ctx.sampleRate;
    low = 0.8 * low + 0.2 * (Math.random() * 2 - 1);
    samples[i] = low * Math.min(1, t * 380) * Math.exp(-42 * t) * 0.42;
  }
  function tone(frequency: number, delay: number) {
    const time = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.043, time + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.41);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(time);
    oscillator.stop(time + 0.43);
  }
  let x = st.x,
    z = st.z,
    count = st.visited.length,
    stride = 0,
    last = 0,
    right = false;
  tone(523.25, 0);
  tone(783.99, 0.105);
  return (bird: boolean) => {
    const distance = Math.hypot(st.x - x, st.z - z);
    x = st.x;
    z = st.z;
    if (st.visited.length > count && !bird && !document.hidden) {
      tone(659.25, 0);
      tone(987.77, 0.125);
    }
    count = st.visited.length;
    if (st.flying || bird || document.hidden || distance > 1.1) {
      stride = 0;
      return;
    }
    stride += distance;
    if (distance === 0 || stride < 1.9 || ctx.currentTime - last < 0.205) return;
    stride = 0;
    last = ctx.currentTime;
    const sound = ctx.createBufferSource();
    sound.buffer = steps;
    right = !right;
    sound.playbackRate.value = right ? 1.04 : 0.92;
    sound.connect(ctx.destination);
    sound.start();
  };
}
