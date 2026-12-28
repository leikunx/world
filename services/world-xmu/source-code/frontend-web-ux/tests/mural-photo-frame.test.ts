import { expect, test } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import { framing } from "../src/pages/home/framing";
import { Game } from "../src/pages/home/game";
import { dragonBoat, murals, type Mural } from "../src/pages/home/mural-catalog";
import {
  boreLength,
  borePoint,
  boreRadius,
  boreStation,
  muralY,
  ribHeight,
  wallPoint,
} from "../src/pages/home/mural-space";
import {
  frameMural,
  muralFocus,
  muralOffset,
  muralStory,
  muralTour,
  muralWalkPose,
  nearbyMuralAngle,
} from "../src/pages/home/mural-tour";
import { tunnelFloor } from "../src/pages/home/relief";

const desktop = { width: 1440, height: 900, top: 130, bottom: 832 };
const views = [
  desktop,
  { width: 960, height: 568, top: 154, bottom: 485 },
  { width: 390, height: 844, top: 255, bottom: 766 },
  { width: 844, height: 390, top: 155, bottom: 298 },
  { width: 320, height: 568, top: 218, bottom: 454 },
  { width: 270, height: 920, top: 292, bottom: 825 },
];

function projectedEdges(camera: PerspectiveCamera, work: Mural) {
  const low = muralY - work.height / 2;
  const high = muralY + work.height / 2;
  const heights = [low, high];
  for (let i = 0; ribHeight(i) < high; i++) {
    if (ribHeight(i) > low) heights.push(ribHeight(i));
  }
  return heights.map((y) => {
    const left = new Vector3(...wallPoint(work, 0, y)).project(camera);
    const right = new Vector3(...wallPoint(work, 1, y)).project(camera);
    return { left, right };
  });
}

test("mural framing keeps curved artwork edges inside the space between controls", () => {
  const camera = new PerspectiveCamera(43, 1, 0.12, 2400);
  for (const bounds of views) {
    camera.aspect = bounds.width / bounds.height;
    for (let angle = 0; angle < murals.length; angle++) {
      const work = murals[muralFocus(angle) - 1]!;
      for (const offset of [-1, 0, 1] as const) {
        expect(frameMural(camera, angle, bounds, offset)).toBe(true);
        const station = boreStation(camera.position.x, camera.position.z);
        const [x, , z] = borePoint(station, 0, 0);
        const radius = Math.hypot(camera.position.x - x, camera.position.z - z);
        expect(radius).toBeLessThan(boreRadius(camera.position.y - tunnelFloor));
        const clipped = projectedEdges(camera, work).filter(
          ({ left, right }) =>
            left.x >= right.x ||
            [left, right].some((point) => {
              const pixelY = ((1 - point.y) * bounds.height) / 2;
              return Math.abs(point.x) > 0.95 || pixelY < bounds.top || pixelY > bounds.bottom;
            }),
        );
        expect({ angle, offset, bounds, clipped }).toEqual({ angle, offset, bounds, clipped: [] });
      }
    }
  }
});

test("the original desktop portrait and walk-through directions retain their indices", () => {
  const camera = new PerspectiveCamera(60, desktop.width / desktop.height, 0.12, 2400);
  expect(frameMural(camera, 0, desktop)).toBe(true);
  const [x, y, z, , , , fov] = muralTour.views[0]!;
  expect(camera.position.toArray()).toEqual([x, y, z]);
  expect(camera.fov).toBeCloseTo(fov, 7);
  expect(muralFocus(0)).toBe(dragonBoat.number);
  for (let angle = 100; angle <= 103; angle++) {
    expect(frameMural(camera, angle, desktop)).toBe(false);
    expect(muralWalkPose(angle)).toBeUndefined();
    expect(muralStory(angle)).toBeUndefined();
  }
  expect(muralTour.chapters?.[100]?.building).toContain("右手边");
  expect(muralTour.chapters?.[101]?.building).toContain("左手边");
  expect(muralStory(0)?.muralNumber).toBe(dragonBoat.number);
  expect(muralOffset("-1")).toBe(-1);
  expect(muralOffset("1")).toBe(1);
  expect(muralOffset("invalid")).toBe(0);
});

test("the walk presets stand across from the same painting and allow left and right room", () => {
  const game = new Game();
  for (const angle of [0, 2]) {
    const art = murals[muralFocus(angle) - 1]!;
    for (const offset of [-1, 0, 1] as const) {
      const [position, yaw, pitch] = muralWalkPose(angle, offset)!;
      const station = boreStation(position.x, position.z);
      const [x, , z] = borePoint(station, 0, 0);
      expect(Math.sign(position.z - z)).toBe(-art.side);
      expect(Math.hypot(position.x - x, position.z - z)).toBeCloseTo(2.4, 7);
      if (offset)
        expect((station - art.station) * art.side * -offset).toBeGreaterThan(art.width / 2);
      else expect(station).toBeCloseTo(art.station, 7);
      const [tx, , tz] = wallPoint(art, 0.5, muralY);
      expect(yaw).toBeCloseTo(Math.atan2(tx - position.x, position.z - tz), 7);
      expect(game.teleport(position, yaw, pitch)).toBe(true);
      expect(game.underground).toBe(true);
      expect(game.height).toBeCloseTo(tunnelFloor, 6);
      expect(game.view).toBeCloseTo(yaw, 7);
    }
  }

  const [position, yaw] = muralWalkPose(0)!;
  expect(nearbyMuralAngle(position.x, position.z, yaw)).toBe(0);
  const [x, , z] = borePoint(boreLength / 2, 4.5, 0);
  expect(nearbyMuralAngle(x, z)).toBeUndefined();
});

test("a photo saves the current rendered canvas only after the selected mural is ready", () => {
  const calls: string[] = [];
  const canvas = Object.assign(new EventTarget(), {
    toBlob(finish: (blob: Blob | null) => void, mimeType: string) {
      calls.push(mimeType);
      finish(null);
    },
  });
  const shutter = { onclick: () => {}, disabled: false, textContent: "保存照片" };
  const reset = { onclick: () => {} };
  const document = {
    querySelector(selector: string) {
      if (selector === "#world") return canvas;
      if (selector === "#savePhoto") return shutter;
      return { valueAsNumber: 1 };
    },
    getElementById(id: string) {
      return id === "resetPhoto" ? reset : { textContent: "厦大龙舟队" };
    },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: document });
  try {
    let ready = false;
    const frame = framing(
      new PerspectiveCamera(),
      { hidden: false, dataset: {} } as HTMLElement,
      () => ready,
    );
    shutter.onclick();
    ready = true;
    frame.capture();
    expect(calls).toEqual([]);

    shutter.onclick();
    ready = false;
    frame.capture();
    expect(calls).toEqual([]);

    ready = true;
    shutter.onclick();
    frame.cancelCapture();
    frame.capture();
    expect(calls).toEqual([]);

    shutter.onclick();
    frame.capture();
    frame.capture();
    expect(calls).toEqual(["image/png"]);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("all three story panels resolve by the selected artwork and preserve source dates", () => {
  for (const number of [69, 1, 34]) {
    const angle = muralTour.views.findIndex((_, i) => muralFocus(i) === number);
    const story = muralStory(angle)!;
    expect(story.title).toBe(murals[number - 1]!.title);
    expect(story.documentedYear).toBe(
      Math.min(...story.sources.map(({ publishedOn }) => Number(publishedOn.slice(0, 4)))),
    );
    expect(story.creationYear).toBeNull();
    expect(story.muralPermission).toBe("未核实");
    expect(story.photoPermission).toBe("未核实");
  }
});
