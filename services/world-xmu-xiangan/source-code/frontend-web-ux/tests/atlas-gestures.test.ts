import { expect, test } from "bun:test";
import { PerspectiveCamera } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { bindAtlasGestures, bindAtlasMotion } from "@libraries/campus-ui/atlas";

function setup() {
  const camera = new PerspectiveCamera(44, 1.6);
  camera.position.set(8, 6, 30);
  const ownerDocument = new EventTarget();
  const held = new Set<number>();
  const surface = Object.assign(new EventTarget(), {
    ownerDocument,
    style: {},
    clientWidth: 1280,
    clientHeight: 800,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    setPointerCapture: (id: number) => held.add(id),
    hasPointerCapture: (id: number) => held.has(id),
    releasePointerCapture(id: number) {
      if (held.delete(id)) send("lostpointercapture", id);
    },
  });
  const canvas = surface as unknown as HTMLElement;
  const controls = new OrbitControls(camera, canvas);
  let active = true,
    connections = 0;
  const motion = bindAtlasMotion(
    controls,
    () => active,
    () => {},
  );
  const taps: number[][] = [];
  const cancel = bindAtlasGestures(
    canvas,
    {
      connect(root) {
        connections++;
        controls.connect(root);
      },
    },
    motion,
    () => active,
    (end, start) => taps.push([start.clientX, start.clientY, end.clientX, end.clientY]),
  );
  function send(type: string, id = 1, x = 100, y = 100, button = 0, touch = false) {
    const event = Object.assign(new Event(type), {
      clientX: x,
      clientY: y,
      pageX: x,
      pageY: y,
      pointerId: id,
      pointerType: touch ? "touch" : "mouse",
      button,
      isPrimary: id === 1,
    });
    surface.dispatchEvent(event);
    if (type === "pointerup" || type === "pointermove") ownerDocument.dispatchEvent(event);
  }
  return {
    camera,
    controls,
    motion,
    taps,
    held,
    cancel,
    send,
    connections: () => connections,
    hide() {
      active = false;
      controls.enabled = false;
    },
    wheel() {
      const e = Object.assign(new Event("wheel", { cancelable: true }), {
        clientX: 640,
        clientY: 400,
        deltaY: 120,
        deltaMode: 0,
      });
      surface.dispatchEvent(e);
      return e.defaultPrevented;
    },
  };
}

test("lost capture or a suspended map releases the drag without moving the camera", () => {
  for (const lost of [true, false]) {
    const { camera, controls, motion, taps, held, cancel, send, connections, wheel } = setup();
    send("pointerdown");
    expect(motion.interacting).toBe(true);
    send("lostpointercapture", 9);
    expect(connections()).toBe(0);
    const before = camera.position.clone();
    if (lost) {
      held.delete(1);
      send("lostpointercapture");
    } else cancel();
    expect(motion.interacting).toBe(false);
    expect(held.size).toBe(0);
    expect(connections()).toBe(1);
    cancel();
    send("pointermove", 1, 400);
    expect(camera.position.equals(before)).toBe(true);
    expect(wheel()).toBe(true);
    expect(camera.position.equals(before)).toBe(false);
    send("pointerup");
    expect(taps).toEqual([]);
    send("pointerdown");
    send("pointerup", 1, 103, 104);
    expect(taps).toEqual([[100, 100, 103, 104]]);
    expect(connections()).toBe(1);
    controls.dispose();
  }
});

test("dragging away and back, cancellation and secondary buttons never select a place", () => {
  const { controls, send, taps, hide, connections } = setup();
  send("pointerdown");
  send("pointermove", 1, 106);
  send("pointerup");
  send("pointerdown");
  send("pointerup", 1, 103, 105);
  send("pointerdown", 1, 100, 100, 2);
  send("pointerup");
  send("pointerdown", 2);
  send("pointerup", 2);
  send("pointerdown");
  send("pointercancel");
  send("pointerup");
  send("pointerdown");
  hide();
  send("pointerup");
  send("pointerdown");
  send("pointerup");
  expect(taps).toEqual([]);
  expect(connections()).toBe(0);
  controls.dispose();
});

test("a pinch never becomes a tap and a fresh gesture works after two interrupted touches", () => {
  const { controls, send, taps, cancel, connections, wheel, held } = setup();
  const touch = (type: string, id: number) => send(type, id, 100 * id, 80, 0, true);
  for (const interrupt of [false, true]) {
    touch("pointerdown", 1);
    touch("pointerdown", 2);
    if (interrupt) {
      held.add(2);
      cancel();
      expect(held.size).toBe(0);
    }
    touch("pointerup", 1);
    held.delete(1);
    touch("pointerup", 2);
    expect(taps).toEqual([]);
    expect(wheel()).toBe(true);
  }
  expect(connections()).toBe(1);
  touch("pointerdown", 1);
  touch("pointerup", 1);
  expect(taps).toEqual([[100, 80, 100, 80]]);
  controls.dispose();
});

test("a delayed release or a different pointer cannot complete a cancelled selection", () => {
  const { controls, send, taps, cancel } = setup();
  send("pointerdown");
  cancel();
  send("pointerup");
  expect(taps).toEqual([]);
  send("pointerdown", 1, 100, 100, 0, true);
  send("pointerup", 2, 100, 100, 0, true);
  send("pointerup", 1, 100, 100, 0, true);
  expect(taps).toEqual([]);
  controls.dispose();
});
