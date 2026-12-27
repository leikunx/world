import { writeFile } from "node:fs/promises";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { Object3D, Scene } from "three";
import { required } from "../../backend-service/characters";
import { isSaveData } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { saveKey } from "../src/pages/home/persistence";
import { qualityKey } from "../src/shared/game-quality";
import { seedSave } from "./local-progress";

const viewport = { width: 1154, height: 662 };
const shore = { x: -538.24, z: -245.4, yaw: 16.91 };
const hover = {
  player: { x: -542.86, z: -243.64, yaw: 16.91 },
  view: -3.93032088600328,
  pitch: 0.29544333333292355,
  flightY: 54,
};

type Joint =
  | "Pelvis"
  | "Torso"
  | "Head"
  | "Hand_L"
  | "Hand_R"
  | "Shin_L"
  | "Shin_R"
  | "Boot_L"
  | "Boot_R";
type ScreenPoint = { x: number; y: number; z: number };
type Sample = {
  time: number;
  speed: number;
  height: number;
  flying: boolean;
  falling: boolean;
  clearance: number | null;
  visible: boolean;
  rack: string[];
  bank: number;
  nose: number;
  hip: number[];
  twist: number;
  points: Record<Joint, ScreenPoint>;
};
type Observation = { frames: Sample[] };
declare global {
  interface Window {
    tideLake?: Observation;
  }
}

test.use({ viewport, deviceScaleFactor: 2 });

async function observeDraw(page: Page) {
  await page.addInitScript(() => {
    if (location.protocol !== "http:") return;
    const frames: Sample[] = [];
    window.tideLake = { frames };
    const devtools = new EventTarget();
    Object.assign(window, { __THREE_DEVTOOLS__: devtools });
    const joints: Joint[] = [
      "Pelvis",
      "Torso",
      "Head",
      "Hand_L",
      "Hand_R",
      "Shin_L",
      "Shin_R",
      "Boot_L",
      "Boot_R",
    ];
    devtools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (!scene?.isScene) return;
      const previous = scene.onAfterRender;
      let board: Object3D | undefined;
      let rig: Object3D | undefined;
      let bones: Record<Joint, Object3D> | undefined;
      // Three's devtools observer lets the test read the actual render
      // camera and rig. It adds no game diagnostics or test input hooks.
      scene.onAfterRender = function (...args) {
        previous.apply(this, args);
        const [renderer, , camera] = args;
        const game = window.game;
        if (renderer.domElement.id !== "world" || !game) return;
        if (!board) {
          if (!game.flying) return;
          board = scene.getObjectByName("Sea · transparent board");
          rig = board?.parent?.parent?.children.find((child) => child.getObjectByName("Pelvis"));
          if (rig) {
            bones = Object.fromEntries(
              joints.map((name) => [name, rig!.getObjectByName(name)]),
            ) as Record<Joint, Object3D>;
          }
        }
        if (!board || !rig || !bones) return;
        const vector = rig.position.clone();
        const quaternion = rig.quaternion.clone();
        const inverse = rig.getWorldQuaternion(quaternion.clone()).invert();
        const worldPoint = (joint: Joint) => bones![joint].getWorldPosition(vector.clone());
        const modelHeading = (joint: Joint) => {
          const rotation = bones![joint].getWorldQuaternion(quaternion).premultiply(inverse);
          const across = vector.set(1, 0, 0).applyQuaternion(rotation);
          return -Math.atan2(across.z, across.x);
        };
        const deck = board.getWorldQuaternion(quaternion.clone()).premultiply(inverse);
        const bounds = renderer.domElement.getBoundingClientRect();
        const points = Object.fromEntries(
          joints.map((joint) => {
            const { x, y, z } = worldPoint(joint).project(camera);
            return [
              joint,
              {
                x: bounds.x + (x + 1) * bounds.width * 0.5,
                y: bounds.y + (1 - y) * bounds.height * 0.5,
                z,
              },
            ];
          }),
        ) as Record<Joint, ScreenPoint>;
        frames.push({
          time: performance.now(),
          speed: game.speed,
          height: game.height,
          flying: game.flying,
          falling: game.falling,
          clearance: game.falling ? game.touchdownClearance : null,
          visible: !!(board.visible && board.parent?.visible && rig.visible),
          rack: board.parent?.children.map(({ name }) => name) ?? [],
          bank: vector.set(0, 1, 0).applyQuaternion(deck).x,
          nose: vector.set(0, 0, -1).applyQuaternion(deck).y,
          hip: rig.worldToLocal(worldPoint("Pelvis")).toArray(),
          twist: modelHeading("Pelvis") - modelHeading("Torso"),
          points,
        });
        if (frames.length > 240) frames.shift();
      };
    });
  });
}

async function ready(page: Page, hero: string, outfit: string) {
  await expect(page.locator("#hud")).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-quality", "high");
  await expect(world).toHaveAttribute("data-hero", hero);
  await expect(world).toHaveAttribute("data-outfit", outfit);
  return world;
}

const latest = (page: Page) => page.evaluate(() => window.tideLake?.frames.at(-1));
const snapshot = (page: Page) =>
  page.evaluate(() => {
    const game = window.game;
    return {
      player: { ...game.player },
      height: game.height,
      speed: game.speed,
      view: game.view,
      pitch: game.pitch,
      flying: game.flying,
      falling: game.falling,
    };
  });

const shot = (page: Page, info: TestInfo, phase: string) =>
  page.screenshot({ path: info.outputPath(phase + ".png"), scale: "device" });

async function handCrop(page: Page, info: TestInfo, points: Sample["points"]) {
  const [left, right] = [points.Hand_L, points.Hand_R];
  const x = Math.max(0, Math.floor(Math.min(left.x, right.x) - 22));
  const y = Math.max(0, Math.floor(Math.min(left.y, right.y) - 22));
  const width = Math.min(viewport.width, Math.ceil(Math.max(left.x, right.x) + 22)) - x;
  const height = Math.min(viewport.height, Math.ceil(Math.max(left.y, right.y) + 22)) - y;
  await page.screenshot({
    path: info.outputPath("04-hover-hands.png"),
    scale: "device",
    clip: { x, y, width, height },
  });
}

for (const [character, label, hero, outfit, sign] of [
  ["linyu", "林屿", "Linyu", "薄荷", 1],
  ["zhiqing", "夏知晴", "Zhiqing", "海盐", -1],
] as const) {
  test(`${label}在芙蓉湖 54 米处悬停、侧切、刹停和触地`, async ({ page }, info) => {
    test.setTimeout(100000);
    await observeDraw(page);
    await page.addInitScript((key) => {
      if (location.protocol !== "http:") return;
      localStorage.setItem(key, "high");
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    }, qualityKey);
    const initial = {
      ...new Game().snapshot(),
      character,
      experiences: [...required.sea],
      daylight: 0,
      player: shore,
      view: -1.1703208860032792,
      pitch: -0.06,
    };
    expect(isSaveData(initial)).toBe(true);
    await seedSave(page, initial);
    await page.goto("/");
    let world = await ready(page, hero, outfit);
    await expect(page.locator("#location")).toHaveText("芙蓉湖");
    await expect(world).toHaveAttribute("data-travel", "walk");
    const ground = await snapshot(page);
    expect(Math.hypot(ground.player.x - shore.x, ground.player.z - shore.z)).toBeLessThan(1);
    await page.keyboard.press("f");
    await expect(world).toHaveAttribute("data-travel", "jet");
    await page.waitForFunction(() => window.tideLake?.frames.some((frame) => frame.visible));
    await shot(page, info, "01-launch");
    await page.waitForFunction((height) => {
      const game = window.game;
      return game.flying && !game.inMotion && game.height > height + 8;
    }, ground.height);
    await page.keyboard.down("Space");
    try {
      await page.waitForFunction(() => window.game.height >= 53.5);
    } finally {
      await page.keyboard.up("Space");
    }
    const lifted = await snapshot(page);
    expect(lifted.height).toBeGreaterThanOrEqual(53.5);

    // Restore the review frame through the regular save entry point. The
    // initial climb can drift slightly with frame timing even at the same bank.
    const recorded = { ...initial, ...hover, takeoff: shore };
    expect(isSaveData(recorded)).toBe(true);
    await page.addInitScript(
      ({ key, state }) => {
        if (location.protocol !== "http:") return;
        const previous = JSON.parse(localStorage.getItem(key) ?? "null");
        localStorage.setItem(
          key,
          JSON.stringify({
            revision: (previous?.revision ?? 0) + 1,
            state,
          }),
        );
      },
      { key: saveKey, state: recorded },
    );
    await page.reload();
    world = await ready(page, hero, outfit);
    await expect(page.locator("#location")).toHaveText("芙蓉湖");
    await expect(page.locator("#english")).toContainText(/浪板.*高度 54 m/);
    await expect(world).toHaveAttribute("data-pose", "Hover");
    await page.waitForFunction(() => window.tideLake?.frames.at(-1)?.visible);
    const start = await snapshot(page);
    expect(start).toMatchObject({
      player: hover.player,
      view: hover.view,
      pitch: hover.pitch,
      height: hover.flightY,
      speed: 0,
      flying: true,
    });
    await shot(page, info, "02-review-side");
    // With no controls held, give the balance loop the review's three seconds.
    await page.evaluate(() => new Promise<void>((done) => setTimeout(done, 3000)));
    expect(await snapshot(page)).toEqual(start);
    const steady = (await latest(page))!;
    expect(steady.visible).toBe(true);
    expect(steady.rack).toEqual([
      "Sea · transparent board",
      "Sea · breakers",
      "Sea · airborne spray",
    ]);
    expect(steady.twist * sign).toBeGreaterThan(0.4);
    for (const point of Object.values(steady.points)) {
      expect(point.z).toBeGreaterThan(-1);
      expect(point.z).toBeLessThan(1);
      expect(point.x).toBeGreaterThan(15);
      expect(point.x).toBeLessThan(viewport.width - 15);
      expect(point.y).toBeGreaterThan(15);
      expect(point.y).toBeLessThan(viewport.height - 15);
    }
    await shot(page, info, "03-after-three-seconds");
    await handCrop(page, info, steady.points);

    const go = async (...keys: string[]) => {
      for (const key of keys) await page.keyboard.down(key);
    };
    const stop = async (...keys: string[]) => {
      for (const key of keys) await page.keyboard.up(key);
    };
    await page.keyboard.press("c");
    await go("w");
    try {
      await page.waitForFunction(() => (window.tideLake?.frames.at(-1)?.speed ?? 0) > 20);
      await go(sign > 0 ? "d" : "a");
      try {
        await page.waitForFunction(
          (side) =>
            window.tideLake?.frames.some(
              (frame) => frame.visible && frame.speed > 20 && frame.bank * side < -0.08,
            ),
          sign,
        );
        await shot(page, info, "05-cut");
      } finally {
        await stop(sign > 0 ? "d" : "a");
      }
      // Give the board a straight glide before releasing forward input.
      await page.waitForFunction(() => {
        const frame = window.tideLake?.frames.at(-1);
        return !!frame && frame.speed > 20 && Math.abs(frame.bank) < 0.04;
      });
    } finally {
      await stop("w");
    }
    const bank = await page.evaluate(
      (side) =>
        window.tideLake?.frames.find(
          (frame) => frame.visible && frame.speed > 20 && frame.bank * side < -0.08,
        ),
      sign,
    );
    expect(bank).toBeDefined();
    await page.waitForFunction(() =>
      window.tideLake?.frames.some(
        (frame) => frame.visible && frame.flying && frame.speed < 0.05 && frame.nose > 0.065,
      ),
    );
    const brake = await page.evaluate(() =>
      window.tideLake?.frames.find(
        (frame) => frame.visible && frame.flying && frame.speed < 0.05 && frame.nose > 0.065,
      ),
    );
    expect(brake!.hip[2]).toBeLessThan(steady.hip[2]! - 0.06);
    await shot(page, info, "06-brake");

    await page.keyboard.press("f");
    await expect(world).toHaveAttribute("data-pose", "Drop");
    await page.waitForFunction(() => {
      const frame = window.tideLake?.frames.at(-1);
      return !!frame?.falling && frame.clearance !== null && frame.clearance < 10;
    });
    await shot(page, info, "07-landing-approach");
    await page.waitForFunction(() => !window.game.flying && window.game.canopy === 0, null, {
      timeout: 15000,
    });
    // Water clears the simulation's descent state immediately, during the
    // first contact frame. Let the rendered stance absorb and release the load.
    await page.waitForFunction(() => {
      const contact = window.tideLake?.frames.find((frame) => !frame.flying);
      return !!contact && performance.now() - contact.time >= 220;
    });
    const landing = await page.evaluate(() => {
      const frames = window.tideLake?.frames ?? [];
      const descending = [...frames].reverse().find((frame) => frame.falling);
      const contact = frames.filter(
        (frame) => frame.time > (descending?.time ?? Infinity) && frame.visible && !frame.flying,
      );
      return {
        descending,
        compressed: contact.reduce<Sample | undefined>(
          (lowest, frame) => (!lowest || frame.hip[1]! < lowest.hip[1]! ? frame : lowest),
          undefined,
        ),
        contact,
      };
    });
    await writeFile(
      info.outputPath("lake-poses.json"),
      JSON.stringify({ ground, lifted, start, steady, bank, brake, landing }, null, 2),
    );
    expect(landing.descending?.clearance).toBeLessThan(3);
    expect(landing.compressed?.hip[1]).toBeLessThan(landing.descending!.hip[1]! - 0.02);
    await expect(world).toHaveAttribute("data-travel", /^(walk|water)$/);
    await shot(page, info, "08-after-touchdown");
    expect(await page.evaluate(() => window.game.experiences)).toEqual([...required.sea]);
    expect(await page.pageErrors()).toEqual([]);
  });
}
