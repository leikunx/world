import { expect, test } from "bun:test";
import { bindPointerLook } from "../src/pointer";
import { withDOM } from "./dom";

function exercise(run: (input: ReturnType<typeof setup>) => void, allowLock = true) {
  const doc = Object.assign(new EventTarget(), { pointerLockElement: null as EventTarget | null });
  const events: unknown[] = [];
  function setup() {
    let active = true;
    const canvas = Object.assign(new EventTarget(), {
      setPointerCapture: (id: number) => events.push(["capture", id]),
      requestPointerLock: undefined as (() => Promise<void> | void) | undefined,
    });
    const pointer = bindPointerLook(canvas as unknown as HTMLCanvasElement, {
      active: () => active,
      look: (x, y) => events.push([x, y]),
      save: () => events.push(["save", pointer.dragging]),
      lock: allowLock
        ? { denied: () => events.push("denied"), reset: () => events.push("reset") }
        : undefined,
    });
    function send(type: string, pointerId: number, clientX = 0, clientY = 0) {
      canvas.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX, clientY }));
    }
    return {
      canvas,
      events,
      pointer,
      enable(value: boolean) {
        active = value;
      },
      down: (id: number, x = 0, y = 0) => send("pointerdown", id, x, y),
      move: (id: number, x: number, y: number) => send("pointermove", id, x, y),
      lost: (id: number) => send("lostpointercapture", id),
      click: (pointerType = "mouse") =>
        canvas.dispatchEvent(Object.assign(new Event("click"), { pointerType })),
      lock(target: EventTarget | null) {
        doc.pointerLockElement = target;
        doc.dispatchEvent(new Event("pointerlockchange"));
      },
      mouse: (movementX: number, movementY: number) =>
        doc.dispatchEvent(Object.assign(new Event("mousemove"), { movementX, movementY })),
    };
  }
  withDOM({ document: doc }, () => run(setup()));
  return events;
}

test("drag keeps the first pointer, advances its origin and saves once after release", () => {
  exercise(({ pointer, events, down, move, lost, enable }) => {
    enable(false);
    down(1);
    expect(pointer.dragging).toBe(false);
    enable(true);
    down(0, -2, 4);
    down(2);
    move(2, 6, 8);
    lost(2);
    expect(pointer.dragging).toBe(true);
    move(0, 5, 3);
    enable(false);
    move(0, 2, 1);
    enable(true);
    move(0, 7, -1);
    enable(false);
    lost(0);
    lost(0);
    enable(true);
    move(0, 4, 5);
    expect(pointer.dragging).toBe(false);
    expect(events).toEqual([
      ["capture", 0],
      [7, -1],
      [2, -4],
      ["save", false],
    ]);
  });
});

test("movement suppresses mouse lock across capture loss and reset until a new press", () => {
  exercise(({ canvas, pointer, events, down, move, lost, click, enable }) => {
    canvas.requestPointerLock = () => {
      events.push("lock");
    };
    down(4);
    move(4, 0, 0);
    lost(4);
    click();
    pointer.reset();
    click();
    enable(false);
    down(8);
    enable(true);
    click();
    expect(events).toEqual([
      ["capture", 4],
      [0, 0],
      ["save", false],
    ]);
    down(5);
    pointer.reset();
    lost(5);
    move(5, 4, 4);
    expect(pointer.dragging).toBe(false);
    click("touch");
    click("pen");
    enable(false);
    click();
    enable(true);
    click();
    expect(events.slice(3)).toEqual([["capture", 5], "lock"]);
  });
});

test("only the locked canvas receives scaled motion and unlocking resets input", () => {
  exercise(({ canvas, events, down, lost, mouse, lock, click, enable }) => {
    canvas.requestPointerLock = () => {
      events.push("lock");
    };
    mouse(3, 1);
    lock(new EventTarget());
    mouse(1, 1);
    click();
    down(3);
    lost(3);
    lock(canvas);
    click();
    down(1);
    mouse(-20, 10);
    enable(false);
    mouse(4, 6);
    expect(events).toEqual([
      ["capture", 3],
      ["save", false],
      [-11, 5.5],
    ]);
    lock(null);
    expect(events.slice(3)).toEqual(["reset"]);
  });
});

test("without lock controls the canvas still accepts drag", () => {
  exercise(({ canvas, events, down, move, lost, click, lock, mouse }) => {
    canvas.requestPointerLock = () => {
      events.push("lock");
    };
    click();
    lock(canvas);
    down(8);
    mouse(20, -20);
    lock(null);
    down(2, 1, 1);
    move(2, -3, 7);
    lost(2);
    expect(events).toEqual([
      ["capture", 2],
      [-4, 6],
      ["save", false],
    ]);
  }, false);
});

test("missing, denied and rejected lock requests leave drag available", async () => {
  const result = exercise(({ canvas, events, click, down, move }) => {
    click();
    expect(events).toEqual([]);
    canvas.requestPointerLock = () => {
      throw new Error("denied");
    };
    click();
    expect(events).toEqual(["denied"]);
    canvas.requestPointerLock = () => Promise.reject(new Error("denied"));
    click();
    canvas.requestPointerLock = () => Promise.resolve();
    click();
    down(7);
    move(7, 1, 2);
  });
  await Promise.resolve();
  expect(result).toEqual(["denied", ["capture", 7], [1, 2], "denied"]);
});
