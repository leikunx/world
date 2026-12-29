import type { GameAudio } from "../sound";
import { download } from "../../../shared/download";
import {
  historyFrames,
  partTime,
  playbackPart,
  secondsPerFrame,
} from "../../../shared/recital-parts";
import { works } from "../recital-works";

export { works };
type Work = (typeof works)[number];
declare const __RECITAL__: Record<Work["id"], { url: string; bytes: number }>;
type Playback = "loading" | "playing" | "paused" | "muted" | "retry" | "ended";
type Programme = { parts: string[]; sizes: number[]; seconds: number };
const preroll = historyFrames * secondsPerFrame;

async function programme(id: Work["id"], signal: AbortSignal) {
  const source = __RECITAL__[id];
  const bytes = await download(source.url, {
    target: new Uint8Array(source.bytes),
    signal,
    priority: "high",
    idleMs: 12000,
    offlineFallback: true,
  });
  const index: Programme = JSON.parse(new TextDecoder().decode(bytes));
  if (
    !Number.isFinite(index.seconds) ||
    index.seconds <= 0 ||
    !Array.isArray(index.parts) ||
    !Array.isArray(index.sizes) ||
    index.sizes.length !== index.parts.length ||
    index.sizes.some((n) => !Number.isSafeInteger(n) || n < 1 || n > 98_000) ||
    index.parts.length === 0 ||
    index.seconds <= partTime(index.parts.length - 1) ||
    index.seconds > partTime(index.parts.length) ||
    index.parts.some(
      (p) =>
        typeof p !== "string" ||
        !p.startsWith("/assets/rec-" + id + "-") ||
        !/^\/assets\/rec-[a-z]+-[a-f0-9]{16}\.part$/.test(p),
    )
  )
    throw Error("Invalid concert programme");
  return index;
}

// Keep at most three decoded buffers, all on the original sound
// context. Schedule against its sample clock, never animation frames or
// a chain of HTML media ended events. No audio request until a selection.
export class Orchestra {
  work?: Work;
  state: Playback = "paused";
  private offset = 0;
  private current?: AbortController;
  private clock?: AudioContext;
  private origin = 0;
  private end = 0;
  private sources = new Set<AudioBufferSourceNode>();
  // Preserve compressed history across pause, device suspension and retries.
  private prefixes = new Map<number, Uint8Array>();
  private timer?: number;
  duration = 0;
  get playing() {
    return this.state === "playing" || this.state === "loading";
  }
  get position() {
    return this.clock && this.sources.size
      ? Math.min(this.end, Math.max(this.offset, this.clock.currentTime - this.origin))
      : this.offset;
  }
  constructor(
    private sound: GameAudio,
    private changed: () => void,
  ) {
    sound.onSwitch((state) => {
      if (state === "on") {
        if (this.state === "muted" && !document.hidden) this.play();
      } else if (this.playing) this.stop(state === "error" ? "retry" : "muted");
    });
    document.addEventListener("visibilitychange", () => {
      // The sound switch also suspends the shared graph. Deliberately
      // pause downloads on phones that freeze the tab in the background.
      if (document.hidden && this.playing) this.stop("paused");
    });
    window.addEventListener("pagehide", () => this.clear());
  }
  stop(state: Playback = "paused") {
    this.offset = this.position;
    this.current?.abort();
    this.current = undefined;
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
    for (const source of this.sources) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.sources.clear();
    this.clock = undefined;
    this.state = state;
    this.changed();
  }
  clear() {
    this.work = undefined;
    this.stop();
    this.prefixes.clear();
    this.offset = this.duration = 0;
  }
  play(work = this.work) {
    if (!work) return;
    const restart = this.work !== work || this.state === "ended";
    this.stop();
    if (restart) {
      this.prefixes.clear();
      this.offset = this.duration = 0;
    }
    this.work = work;
    this.state = "loading";
    const request = (this.current = new AbortController());
    const { signal } = request;
    this.changed();
    // This call must precede any await on a touch, click or keyboard event.
    const unlock = this.sound.enable();
    void this.queue(work, unlock, signal).catch(() => {
      if (!signal.aborted) this.stop("retry");
    });
  }
  private async queue(work: Work, unlock: ReturnType<GameAudio["enable"]>, signal: AbortSignal) {
    const ctx = await unlock;
    if (signal.aborted) return;
    if (!ctx || ctx.state !== "running") throw Error("Concert sound unavailable");
    this.clock = ctx;
    ctx.addEventListener(
      "statechange",
      () => {
        if (ctx.state !== "running" && !signal.aborted)
          this.stop(ctx.state === "closed" ? "retry" : "paused");
      },
      { signal },
    );
    const index = await programme(work.id, signal);
    if (signal.aborted) return;
    // Leave headroom for stereo peaks after MP3 synthesis and resampling.
    // Use one gain node per play request, never a ramp at a segment boundary.
    const level = ctx.createGain();
    level.gain.value = 0.88;
    level.connect(ctx.destination);
    signal.addEventListener("abort", () => level.disconnect(), { once: true });
    this.duration = index.seconds;
    if (this.offset >= this.duration - 0.015) this.offset = 0;
    let next = 0;
    while (partTime(next + 1) <= this.offset) next++;
    let busy = false;
    const fill = async () => {
      if (busy || signal.aborted) return;
      busy = true;
      try {
        while (next < index.parts.length && this.sources.size < 3) {
          const i = next++;
          const target = new Uint8Array(index.sizes[i]!);
          await download(index.parts[i]!, {
            target,
            signal,
            priority: "high",
            idleMs: 12000,
            offlineFallback: true,
          });
          if (signal.aborted) return;
          const input = playbackPart(target, i, index.parts.length, this.prefixes);
          const data = await ctx.decodeAudioData(input.buffer);
          if (signal.aborted) return;
          const start = partTime(i);
          const seek = Math.max(0, this.offset - start);
          const duration = Math.min(partTime(i + 1), this.duration) - start - seek;
          const skip = (i ? preroll : 0) + seek;
          if (data.numberOfChannels < 1 || data.duration + 0.002 < skip + duration)
            throw Error("Incomplete recording");
          const source = ctx.createBufferSource();
          source.buffer = data;
          source.connect(level);
          // At first play or after an underrun restart the scheduling
          // clock without skipping the music lost to the network.
          if (!this.sources.size || this.origin + start < ctx.currentTime) {
            this.origin = ctx.currentTime + 0.035 - start - seek;
          }
          this.end = start + seek + duration;
          this.sources.add(source);
          source.onended = () => {
            source.disconnect();
            this.sources.delete(source);
            if (signal.aborted) return;
            // A pause right at a boundary can round back into the section
            // that just ended. Retire its prefix when the next one ends.
            this.prefixes.delete(i - 1);
            if (!this.sources.size) {
              this.offset = this.end;
              if (this.offset >= this.duration - 0.001) {
                this.stop("ended");
                return;
              }
              this.state = "loading";
              this.changed();
            }
            void fill();
          };
          source.start(this.origin + start + seek, skip, duration);
          if (this.state !== "playing") {
            this.state = "playing";
            this.changed();
            this.timer ??= window.setInterval(this.changed, 500);
          }
        }
      } catch {
        if (!signal.aborted) this.stop("retry");
      } finally {
        busy = false;
      }
    };
    await fill();
  }
}
