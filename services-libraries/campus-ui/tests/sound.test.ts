import { expect, test } from "bun:test";
import { createSound } from "../src/sound";
import { soundSession } from "../src/sound-session";
import { withDOM } from "./dom";

function player() {
  const log: string[] = [];
  let count = 0;
  let visible = true;
  const pending: { resolve(): void; reject(): void }[] = [];
  class Context {
    id = ++count;
    async suspend() {
      log.push("suspend " + this.id);
    }
    async close() {
      log.push("close " + this.id);
      throw new Error("already closing");
    }
  }
  const audio = soundSession({
    load(ctx) {
      const { id } = ctx as unknown as Context;
      log.push("load " + id);
      return new Promise((resolve, reject) => {
        pending.push({
          resolve: () =>
            resolve({
              createSound: () => ({
                bell: () => log.push("bell " + id),
                pause: () => log.push("pause " + id),
                jump() {},
                step() {},
                capture() {},
              }),
            }),
          reject: () => reject(new Error("unavailable")),
        });
      });
    },
    audible: () => visible,
    changed: (state) => log.push(state),
  });

  function toggle() {
    let result!: Promise<void>;
    withDOM({ AudioContext: Context }, () => {
      result = audio.toggle();
    });
    return result;
  }
  return {
    audio,
    log,
    toggle,
    pending,
    hide() {
      visible = false;
      audio.pause();
    },
  };
}

test("late success or failure cannot change a new session or its button", async () => {
  for (const finish of ["resolve", "reject"] as const) {
    const { audio, log, toggle, pending } = player();
    expect(log).toEqual([]);
    const old = toggle();
    expect(log).toEqual(["load 1"]);
    const off = toggle();
    const next = toggle();
    expect(log).toEqual(["load 1", "close 1", "off", "load 2"]);
    pending[1]!.resolve();
    await next;
    const current = audio.sound;
    expect(current).toBeDefined();
    pending[0]![finish]();
    await Promise.all([old, off]);
    expect(audio.sound).toBe(current);
    expect(log.slice(4)).toEqual(["bell 2", "on"]);
    await toggle();
    expect(log.slice(-3)).toEqual(["pause 2", "close 2", "off"]);
    expect(audio.sound).toBeUndefined();
  }
});

test("suspend a pending context and keep its first bell silent while hidden", async () => {
  const { audio, toggle, hide, log, pending } = player();
  const ready = toggle();
  hide();
  expect(log).toEqual(["load 1", "suspend 1"]);
  pending[0]!.resolve();
  await ready;
  expect(log.slice(2)).toEqual(["pause 1", "on"]);
  audio.pause();
  expect(log.at(-1)).toBe("pause 1");
});

test("a failed load releases its context before retry", async () => {
  const { toggle, log, pending } = player();
  const first = toggle();
  pending[0]!.reject();
  await first;
  expect(log).toEqual(["load 1", "close 1", "failed"]);
  const again = toggle();
  pending[1]!.resolve();
  await again;
  expect(log.slice(-3)).toEqual(["load 2", "bell 2", "on"]);
});

test("sleep 500 ms after the last voice and interrupt a note on pause", () => {
  const events: string[] = [];
  const voices: { onended?: (() => void) | null }[] = [];
  let sleep: (() => void) | undefined;
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  const context = {
    currentTime: 0,
    state: "running",
    async suspend() {
      events.push("suspend");
    },
    async resume() {
      events.push("resume");
    },
    createGain: () => ({ gain: param, connect() {} }),
    createOscillator() {
      const voice = {
        frequency: param,
        connect() {},
        start() {},
        onended: null,
        disconnect() {
          events.push("disconnect");
        },
        stop(at?: number) {
          if (at === undefined) events.push("stop");
        },
      };
      voices.push(voice);
      return voice;
    },
  };
  const document = { hidden: false };
  const window = {
    setTimeout(fn: () => void, ms: number) {
      expect(ms).toBe(500);
      sleep = fn;
      return 1;
    },
  };
  withDOM(
    {
      document,
      window,
      clearTimeout: () => {
        sleep = undefined;
      },
    },
    () => {
      const sound = createSound(context as unknown as AudioContext);
      sound.bell();
      expect(voices).toHaveLength(2);
      voices[0]!.onended!();
      expect(sleep).toBeUndefined();
      voices[1]!.onended!();
      expect(sleep).toBeDefined();
      sound.step(false);
      expect(sleep).toBeUndefined();
      voices[2]!.onended!();
      sleep!();
      sound.jump();
      sound.pause();
      sound.pause();
      document.hidden = true;
      sound.capture();
      expect(voices).toHaveLength(4);
      expect(voices[3]!.onended).toBeNull();
      expect(events).toEqual(["suspend", "resume", "disconnect", "stop", "suspend"]);
    },
  );
});
