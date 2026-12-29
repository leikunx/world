import { expect, test } from "bun:test";
import { PerspectiveCamera } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { bindAtlasMotion } from "@libraries/campus-ui/atlas";

function setup() {
  const camera = new PerspectiveCamera(44, 1.6);
  camera.position.set(0, 0, 14);
  const controls = new OrbitControls(camera);
  const events: boolean[] = [];
  let active = true;
  const motion = bindAtlasMotion(
    controls,
    () => active,
    (manual) => events.push(manual),
  );
  const send = (type: "start" | "end" | "change") => controls.dispatchEvent({ type });
  return { controls, camera, events, send, motion, hide: () => (active = false) };
}

test("ignore wheel noise only after drawing the same eye and target", () => {
  const { camera, controls, send, events, motion } = setup();
  send("start");
  send("change");
  expect(events).toEqual([true]);
  motion.rendered();
  events.length = 0;
  for (let i = 0; i < 6; i++) {
    camera.position.x += 1e-9;
    controls.target.z -= 1e-9;
    send("change");
  }
  expect(events).toEqual([]);
  camera.position.x += 6e-9;
  send("change");
  expect(events).toEqual([true]);
  // A pending draw is not the last rendered frame.
  send("change");
  expect(events).toEqual([true, true]);
  motion.rendered();
  send("change");
  expect(events).toHaveLength(2);
  controls.target.y += 2e-8;
  send("change");
  expect(events).toEqual([true, true, true]);
});

test("explicit changes still redraw and interrupted gestures return to automatic updates", () => {
  const { events, motion, send } = setup();
  motion.rendered();
  send("change");
  expect(motion.interacting).toBe(false);
  send("start");
  expect(motion.interacting).toBe(true);
  send("change");
  send("end");
  expect(motion.interacting).toBe(false);
  send("change");
  send("start");
  motion.cancel();
  expect(motion.interacting).toBe(false);
  send("change");
  expect(events).toEqual([false, false, false]);
});

test("inactive maps and independent controls do not share gesture state", () => {
  const a = setup();
  const b = setup();
  a.send("start");
  a.hide();
  a.send("change");
  a.send("end");
  a.send("change");
  expect(a.events).toEqual([]);
  expect(b.motion.interacting).toBe(false);
  b.send("change");
  expect(b.events).toEqual([false]);
});

test("both zoom limits still receive wheel events and reverse on the next gesture", () => {
  for (const sign of [-1, 1]) {
    const { controls, camera, events, motion } = setup();
    const surface = Object.assign(new EventTarget(), {
      ownerDocument: new EventTarget(),
      style: {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 800 }),
    });
    controls.connect(surface as unknown as HTMLElement);
    try {
      controls.minDistance = 14;
      controls.maxDistance = 7900;
      controls.zoomToCursor = true;
      controls.screenSpacePanning = false;
      const distance = sign < 0 ? controls.minDistance : controls.maxDistance;
      camera.position.setFromSphericalCoords(distance, 0.83, 0.25);
      controls.update();
      camera.updateMatrixWorld();
      events.length = 0;
      motion.rendered();
      const wheel = (deltaY: number) => {
        const e = Object.assign(new Event("wheel", { cancelable: true }), {
          deltaMode: 0,
          deltaY,
          clientX: 208,
          clientY: 172,
        });
        surface.dispatchEvent(e);
        expect(e.defaultPrevented).toBe(true);
        expect(motion.interacting).toBe(false);
      };
      for (let i = 0; i < 8; i++) wheel(sign * 120);
      expect(events).toEqual([]);
      expect(controls.getDistance()).toBeCloseTo(distance, 7);
      wheel(-sign * 120);
      expect(events).toEqual([true]);
      expect((distance - controls.getDistance()) * sign).toBeGreaterThan(0);
    } finally {
      controls.dispose();
    }
  }
});
