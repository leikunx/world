import { expect, test } from "bun:test";
import { PerspectiveCamera } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { bindAtlasOrbit } from "@libraries/campus-ui/atlas";

function atlas(distance: number, restore?: (controls: OrbitControls) => void) {
  const camera = new PerspectiveCamera();
  camera.position.set(0, 0, distance);
  const controls = new OrbitControls(camera);
  controls.minDistance = 14;
  controls.maxDistance = 7900;
  const buttons = {
    plus: { onclick: () => {} },
    minus: { onclick: () => {} },
    north: { onclick: () => {} },
    top: { onclick: () => {} },
  };
  const events: string[] = [];
  function manual() {
    events.push("manual");
    restore?.(controls);
  }
  function update() {
    events.push("redraw");
    controls.update();
  }
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const document = { getElementById: (id: keyof typeof buttons) => buttons[id] };
  try {
    Object.defineProperty(globalThis, "document", { configurable: true, value: document });
    const pan = bindAtlasOrbit(controls, manual, update);
    return { camera, controls, buttons, pan, events };
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

test("each zoom button stops at its limit without redrawing and can reverse immediately", () => {
  for (const [distance, forward, reverse, stop, back] of [
    [16, "plus", "minus", 14, 14 / 0.72],
    [7000, "minus", "plus", 7900, 7900 * 0.72],
  ] as const) {
    const { camera, controls, buttons, events } = atlas(distance);
    buttons[forward].onclick();
    expect(controls.getDistance()).toBeCloseTo(stop, 9);
    expect(events).toEqual(["manual", "redraw"]);
    events.length = 0;
    const atLimit = camera.position.clone();
    for (let n = 0; n < 8; n++) buttons[forward].onclick();
    expect(camera.position.equals(atLimit)).toBe(true);
    expect(events).toEqual(Array(8).fill("manual"));
    events.length = 0;
    buttons[reverse].onclick();
    expect(events).toEqual(["manual", "redraw"]);
    expect(controls.getDistance()).toBeCloseTo(back, 9);
  }
});

test("stop the tour before reading the restored eye and target", () => {
  const { camera, controls, buttons, events } = atlas(14, (orbit) => {
    orbit.target.set(70, -20, 9);
    orbit.object.position.copy(orbit.target).addScalar(100);
    orbit.update();
  });
  buttons.plus.onclick();
  expect(events).toEqual(["manual", "redraw"]);
  expect(controls.target.toArray()).toEqual([70, -20, 9]);
  const offset = camera.position.clone().sub(controls.target);
  for (const value of offset.toArray()) expect(value).toBeCloseTo(72, 10);
});

test("overhead view toggles back to an oblique angle and north retains the pitch", () => {
  const { camera, controls, buttons } = atlas(250);
  camera.position.setFromSphericalCoords(250, 1, 0.6);
  controls.update();
  buttons.top.onclick();
  expect(controls.getPolarAngle()).toBeCloseTo(0.001, 8);
  expect(controls.getAzimuthalAngle()).toBeCloseTo(0.6, 8);
  buttons.top.onclick();
  expect(controls.getPolarAngle()).toBeCloseTo(0.77, 8);
  buttons.north.onclick();
  expect(controls.getPolarAngle()).toBeCloseTo(0.77, 8);
  expect(controls.getAzimuthalAngle()).toBeCloseTo(0, 8);
  expect(controls.getDistance()).toBeCloseTo(250, 8);
});

test("pan follows the camera heading and moves the eye with the target", () => {
  const { camera, controls, pan, events } = atlas(100);
  camera.position.set(100, 0, 0);
  controls.update();
  const offset = camera.position.clone();
  pan(1, 0);
  expect(controls.target.z).toBeCloseTo(-3.8, 10);
  expect(controls.target.x).toBeCloseTo(0, 10);
  expect(controls.target.y).toBeCloseTo(0, 10);
  pan(0, -1);
  expect(controls.target.x).toBeCloseTo(-3.8, 10);
  expect(camera.position.clone().sub(controls.target).distanceTo(offset)).toBeLessThan(1e-10);
  expect(events).toEqual(["manual", "redraw", "manual", "redraw"]);
});
