import { expect, test } from "bun:test";
import { bindMapGestures } from "../src/map-gestures";

function fixture() {
  const log: unknown[] = [];
  const rect = { left: 11, top: 29 };
  const field = {
    getBoundingClientRect() {
      log.push("rect");
      return rect;
    },
    setPointerCapture(id: number) {
      log.push(["capture", id]);
      if (id === 9) throw Error("no capture");
    },
  } as HTMLElement;
  const release = bindMapGestures(
    field,
    {
      move: (x, y) => log.push(["move", x, y]),
      zoom: (factor, x, y) => log.push(["zoom", factor, x, y]),
    },
    () => log.push("paint"),
  );
  const down = (pointerId: number, clientX: number, clientY: number, button = 0) =>
    field.onpointerdown!({ pointerId, clientX, clientY, button } as PointerEvent);
  const drag = (pointerId: number, clientX: number, clientY: number) =>
    field.onpointermove!({ pointerId, clientX, clientY } as PointerEvent);
  return { field, log, rect, release, down, drag };
}

test("wheel prevents scrolling before zooming at the current field-relative point", () => {
  const { field, log, rect } = fixture();
  for (const deltaY of [125, -62.5]) {
    field.onwheel!({
      preventDefault() {
        log.push("prevent");
      },
      clientX: 85,
      clientY: 32,
      deltaY,
    } as WheelEvent);
    expect(log.splice(0)).toEqual([
      "prevent",
      "rect",
      ["zoom", Math.exp(deltaY > 0 ? -0.2 : 0.1), 85 - rect.left, 3],
      "paint",
    ]);
    rect.left += 8;
  }
});

test("only captured primary drags pan, using the most recent position", () => {
  const { down, drag, log } = fixture();
  down(3, 4, 5, 1);
  drag(3, 10, 20);
  expect(() => down(9, 5, 7)).toThrow("no capture");
  drag(9, 20, 30);
  down(3, 5, 11);
  drag(3, 3, 15);
  drag(3, 4, 6);
  expect(log).toEqual([
    ["capture", 9],
    ["capture", 3],
    ["move", -2, 4],
    "paint",
    ["move", 1, -9],
    "paint",
  ]);
});

test("two pointers zoom around the stationary finger and ignore a third", () => {
  const { down, drag, log, rect } = fixture();
  down(1, 12, 31);
  down(2, 15, 35);
  down(3, 80, 40);
  drag(3, 50, 60);
  drag(2, 18, 39);
  rect.top = 21;
  drag(1, 15, 35);
  expect(log).toEqual([
    ["capture", 1],
    ["capture", 2],
    "rect",
    ["zoom", 2, 1, 2],
    "paint",
    "rect",
    ["zoom", 0.5, 7, 18],
    "paint",
  ]);
});

test("a previous gap of at most two pixels still updates positions and repaints", () => {
  const { down, drag, log } = fixture();
  down(1, 12, 31);
  down(2, 12, 31);
  drag(2, 14, 31);
  drag(2, 14.5, 31);
  drag(2, 17, 31);
  expect(log).toEqual([
    ["capture", 1],
    ["capture", 2],
    "rect",
    "paint",
    "rect",
    "paint",
    "rect",
    ["zoom", 2, 1, 2],
    "paint",
  ]);
});

test("each map drops only the released pointer and leaves extra release events to the caller", () => {
  const a = fixture(),
    b = fixture();
  expect(a.field.onpointerup).toBeUndefined();
  expect(a.field.onpointercancel).toBeUndefined();
  a.down(1, 14, 15);
  b.down(1, 18, 20);
  a.down(2, 30, 40);
  a.field.onlostpointercapture!({ pointerId: 1 } as PointerEvent);
  a.drag(1, 23, 29);
  a.drag(2, 12, 30);
  a.release({ pointerId: 2 } as PointerEvent);
  a.drag(2, 10, 5);
  b.drag(1, 24, 27);
  expect(a.log).toEqual([["capture", 1], ["capture", 2], ["move", -18, -10], "paint"]);
  expect(b.log).toEqual([["capture", 1], ["move", 6, 7], "paint"]);
});
