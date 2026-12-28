import { jest } from "bun:test";

// Allow Response streams and pending promise handlers to settle between
// virtual deadlines. Capture the real event loop before faking the timers.
export function retryClock() {
  const immediate = globalThis.setImmediate;
  const turn = () => new Promise<void>((resolve) => immediate(resolve));
  jest.useFakeTimers();
  return {
    async advance(ms: number) {
      await turn();
      jest.advanceTimersByTime(ms);
      await turn();
    },
    [Symbol.dispose]() {
      jest.useRealTimers();
    },
  };
}
