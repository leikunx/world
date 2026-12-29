import { expect, test } from "bun:test";
import { bindJoystick } from "../src/pointer";

function setup() {
  const bounds = { left: 20, top: 10, width: 312.5, height: 150 };
  const events: unknown[] = [];
  const pad = {
    getBoundingClientRect: () => bounds,
    setPointerCapture: (id: number) => events.push(["capture", id]),
  } as unknown as HTMLElement;
  const knob = { style: { transform: "" } } as HTMLElement;
  const stick = bindJoystick(pad, knob, (turn, push, e) => {
    events.push([turn, push, e.pointerId, e.timeStamp, knob.style.transform]);
  });
  function point(pointerId: number, dx: number, dy: number) {
    return {
      pointerId,
      timeStamp: 42,
      clientX: bounds.left + bounds.width / 2 + dx,
      clientY: bounds.top + bounds.height / 2 + dy,
    } as PointerEvent;
  }
  return {
    bounds,
    events,
    stick,
    down: (id: number, x: number, y: number) => pad.onpointerdown!(point(id, x, y)),
    move: (id: number, x: number, y: number) => pad.onpointermove!(point(id, x, y)),
  };
}

test("only the captured pointer can steer or finish, including pointer zero", () => {
  const { events, stick, down, move } = setup();
  move(0, 5, 5);
  down(0, 0, 0);
  down(1, 0, 100);
  move(1, 15, 0);
  expect(stick.release(1)).toBe(false);
  move(0, -300, -400);
  expect(stick.release(0)).toBe(true);
  expect(stick.release(0)).toBe(false);
  move(0, 60, 80);
  expect(events).toEqual([
    ["capture", 0],
    [0, 0, 0, 42, "translate(0px,0px)"],
    [-0.6, 0.8, 0, 42, "translate(-60px,-80px)"],
  ]);
});

test("the knob still tracks movement inside each axis dead zone", () => {
  const { events, down, move } = setup();
  const edge = 0.14 * 100;
  down(5, 14, -14);
  move(5, -14, 15);
  move(5, 15, 14);
  expect(events).toEqual([
    ["capture", 5],
    [0, 0, 5, 42, `translate(${edge}px,-${edge}px)`],
    [0, -0.15, 5, 42, `translate(-${edge}px,15px)`],
    [0.15, 0, 5, 42, `translate(15px,${edge}px)`],
  ]);
});

test("a reset drops stale events and each move uses the current pad size", () => {
  const { bounds, events, stick, down, move } = setup();
  down(3, 0, 200);
  stick.reset();
  move(3, -20, 0);
  expect(stick.release(3)).toBe(false);
  down(4, -20, 0);
  Object.assign(bounds, { left: 150, top: 120, width: 100, height: 60 });
  move(4, 0, -64);
  expect(events).toEqual([
    ["capture", 3],
    [0, -1, 3, 42, "translate(0px,100px)"],
    ["capture", 4],
    [-0.2, 0, 4, 42, "translate(-20px,0px)"],
    [0, 1, 4, 42, "translate(0px,-32px)"],
  ]);
});
