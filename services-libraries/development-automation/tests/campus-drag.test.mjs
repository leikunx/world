import { expect, test } from "bun:test";
import { dragCampus } from "./campus-drag.mjs";

function input(phone, failAt, releaseError) {
  const calls = [];
  const failure = new Error("input");
  const send = async (event, ...values) => {
    calls.push([event, ...values]);
    if (calls.length === failAt) throw failure;
    if (releaseError && (event === "up" || event === "touchEnd")) throw releaseError;
  };
  const cdp = {
    send(command, { type, touchPoints }) {
      expect(command).toBe("Input.dispatchTouchEvent");
      return send(type, touchPoints);
    },
  };
  const page = {
    mouse: {
      move: (x, y) => send("move", x, y),
      down: () => send("down"),
      up: () => send("up"),
    },
    waitForFunction: (fn, arg, options) => send("wait", arg, options.timeout),
  };
  return { calls, failure, run: () => dragCampus(page, cdp, phone, { x: 180, y: 72 }) };
}

for (const phone of [false, true]) {
  const device = phone ? "touch" : "mouse";
  const end = phone ? ["touchEnd", []] : ["up"];
  const move = (x) => (phone ? ["touchMove", [{ x, y: 72, id: 1 }]] : ["move", x, 72]);
  const start = phone
    ? [["touchStart", [{ x: 180, y: 72, id: 1 }]]]
    : [["move", 180, 72], ["down"]];

  test(device + " follows 92 steps and waits for rotation after the second move", async () => {
    const { calls, run } = input(phone);
    await run();
    expect(calls.slice(0, start.length + 3)).toEqual([
      ...start,
      move(189),
      move(198),
      ["wait", null, 4500],
    ]);
    expect(calls).toHaveLength(start.length + 94);
    expect(calls.at(-1)).toEqual(end);
  });

  test(device + " releases once on interruption and preserves the first failure", async () => {
    for (const at of [start.length, start.length + 3, start.length + 93]) {
      const { calls, failure, run } = input(phone, at, new Error("release"));
      await expect(run()).rejects.toBe(failure);
      expect(calls).toHaveLength(at + 1);
      expect(calls.at(-1)).toEqual(end);
    }
  });

  test(device + " reports a release failure after a complete drag", async () => {
    const error = new Error("release");
    const { calls, run } = input(phone, undefined, error);
    await expect(run()).rejects.toBe(error);
    expect(calls).toHaveLength(start.length + 94);
    expect(calls.at(-1)).toEqual(end);
  });
}

test("a failed mouse positioning move needs no release", async () => {
  const { calls, failure, run } = input(false, 1);
  await expect(run()).rejects.toBe(failure);
  expect(calls).toEqual([["move", 180, 72]]);
});
