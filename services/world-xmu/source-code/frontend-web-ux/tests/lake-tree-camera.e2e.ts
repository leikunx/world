import { writeFile } from "node:fs/promises";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { Object3D, Scene } from "three";
import { required } from "../../backend-service/characters";
import { Game } from "../src/pages/home/game";
import { qualityKey } from "../src/shared/game-quality";
import { seedSave } from "./local-progress";

const pitch = 0.02;
const trunkZ = -285;
const cameraJumpZ = -284.6;
const pitchLimit = 0.65;
const characters = [
  {
    character: "linyu",
    label: "林屿",
    hero: "Linyu",
    outfit: "薄荷",
    player: { x: -613.97, z: -278.43, yaw: 6.12 },
    view: 4.578543071596403,
  },
  {
    character: "zhiqing",
    label: "夏知晴",
    hero: "Zhiqing",
    outfit: "海盐",
    player: { x: -614.06, z: -278.81, yaw: 9.42 },
    view: 4.5710430715964,
  },
] as const;

type Point = { x: number; z: number };
type Vector = { x: number; y: number; z: number };
type Key = "d" | "a";
type Input = "KeyD" | "KeyA" | "ShiftLeft" | "ShiftRight";
type Frame = Point & {
  time: number;
  height: number;
  yaw: number;
  view: number;
  pitch: number;
  cameraPitch: number;
  orientation: number[];
  eye: Vector;
  direction: Key | null;
  shift: boolean;
  speed: number;
  boosted: boolean;
  grounded: boolean;
  relocations: number;
  joints: Vector[];
  avatarVisible: boolean;
};
type Proof = { frame: number; image: HTMLCanvasElement };
type Observation = {
  recording: boolean;
  latest?: Frame;
  frames: Frame[];
  inputs: { code: Input; down: boolean; time: number; player: Point }[];
  proofs: Record<string, Proof>;
};

declare global {
  interface Window {
    lakeTreeCamera?: Observation;
  }
}

async function observeDraw(page: Page) {
  await page.addInitScript(
    ({ quality, jumpZ, maxPitch }) => {
      if (location.protocol !== "http:") return;
      localStorage.setItem(quality, "high");
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
      const read: Observation = { recording: false, frames: [], inputs: [], proofs: {} };
      window.lakeTreeCamera = read;
      const keys = new Set<Input>();
      function record(event: KeyboardEvent) {
        const { code } = event;
        if (code !== "KeyA" && code !== "KeyD" && code !== "ShiftLeft" && code !== "ShiftRight")
          return;
        const down = event.type === "keydown";
        if (down) keys.add(code);
        else keys.delete(code);
        if (read.recording && !event.repeat) {
          const { x, z } = window.game.player;
          read.inputs.push({ code, down, time: performance.now(), player: { x, z } });
        }
      }
      window.addEventListener("keydown", record, true);
      window.addEventListener("keyup", record, true);

      const devtools = new EventTarget();
      Object.assign(window, { __THREE_DEVTOOLS__: devtools });
      devtools.addEventListener("observe", (event) => {
        const scene = (event as CustomEvent<Scene>).detail;
        if (!scene?.isScene) return;
        const original = scene.onAfterRender;
        let avatar: Object3D | undefined;
        let anchors: Object3D[] = [];
        scene.onAfterRender = function (...args) {
          original.apply(this, args);
          const [renderer, , camera] = args;
          const game = window.game;
          const canvas = renderer.domElement;
          if (canvas.id !== "world" || !game || camera !== window.walkCamera) return;
          const { x, z, yaw } = game.player;
          const height = game.height;
          if (!avatar) {
            // The mounted player is the scene root positioned at the walking save.
            // Pedestrians can share the skeleton names, so match the player root first.
            avatar = scene.children.find((child) => {
              const p = child.position;
              return (
                Math.hypot(p.x - x, p.z - z) < 0.02 &&
                Math.abs(p.y - height - 0.022) < 0.04 &&
                !!child.getObjectByName("Pelvis")
              );
            });
            anchors = ["Head", "Boot_L", "Boot_R", "Pelvis"].flatMap(
              (name) => avatar?.getObjectByName(name) ?? [],
            );
          }
          if (!avatar || anchors.length !== 4) return;
          const vector = camera.position.clone();
          const joints = anchors.map((joint) => {
            const { x, y, z } = joint.getWorldPosition(vector).project(camera);
            return { x, y, z };
          });
          const visible = anchors.every((joint) => {
            for (let part: Object3D | null = joint; part; part = part.parent) {
              if (!part.visible) return false;
              if (part === scene) return true;
            }
            return false;
          });
          const time = performance.now();
          const frame: Frame = {
            x,
            z,
            time,
            height,
            yaw,
            view: game.view,
            pitch: game.pitch,
            cameraPitch: Math.asin(camera.matrixWorld.elements[9]!),
            orientation: camera.quaternion.toArray(),
            eye: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
            direction: keys.has("KeyD") ? "d" : keys.has("KeyA") ? "a" : null,
            shift: keys.has("ShiftLeft") || keys.has("ShiftRight"),
            speed: game.speed,
            boosted: game.boosted,
            grounded: game.walkingOnGround && !game.firstPerson,
            relocations: game.relocations,
            joints,
            avatarVisible: visible,
          };
          const previous = read.latest;
          read.latest = frame;
          if (!read.recording) return;
          const index = read.frames.push(frame) - 1;
          const { direction, z: playerZ } = frame;
          if (!direction || !previous) return;
          const crossing =
            direction === "d"
              ? previous.z > jumpZ && playerZ <= jumpZ
              : previous.z < jumpZ && playerZ >= jumpZ;
          const names = [];
          if (crossing) names.push(direction === "d" ? "outbound-at-tree" : "return-at-tree");
          if (Math.abs(frame.cameraPitch) > maxPitch) names.push(`${direction}-steep-pitch`);
          for (const name of names) {
            if (read.proofs[name]) continue;
            // High quality composites after the scene pass. Copy the finished
            // canvas in this tick, before the renderer starts the next frame.
            queueMicrotask(() => {
              if (read.proofs[name]) return;
              const image = document.createElement("canvas");
              image.width = canvas.width;
              image.height = canvas.height;
              const ctx = image.getContext("2d");
              if (!ctx) return;
              ctx.drawImage(canvas, 0, 0);
              read.proofs[name] = { frame: index, image };
            });
          }
        };
      });
    },
    { quality: qualityKey, jumpZ: cameraJumpZ, maxPitch: pitchLimit },
  );
}

async function untilZ(page: Page, direction: Key, z: number, shift: boolean) {
  await page.waitForFunction(
    ({ direction, z, shift }) => {
      const frame = window.lakeTreeCamera?.latest;
      return (
        frame?.direction === direction &&
        frame.shift === shift &&
        frame.speed > 0.1 &&
        (direction === "d" ? frame.z <= z : frame.z >= z)
      );
    },
    { direction, z, shift },
    { timeout: 12000 },
  );
}

async function strafe(page: Page, direction: Key, walkTo: number, runTo: number) {
  await page.keyboard.down(direction);
  try {
    await untilZ(page, direction, walkTo, false);
    await page.keyboard.down("Shift");
    await untilZ(page, direction, runTo, true);
  } finally {
    await page.keyboard.up(direction);
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => {
    const frame = window.lakeTreeCamera?.latest;
    return frame?.direction === null && frame.speed < 0.05;
  });
  return page.evaluate(() => window.lakeTreeCamera!.latest!);
}

async function saveEvidence(page: Page, info: TestInfo) {
  const { frames, inputs, images } = await page.evaluate(() => {
    const read = window.lakeTreeCamera!;
    read.recording = false;
    return {
      frames: read.frames,
      inputs: read.inputs,
      images: Object.entries(read.proofs).map(([name, { frame, image }]) => {
        const tile = new OffscreenCanvas(24, 24).getContext("2d")!;
        tile.drawImage(image, 0, 0, 24, 24);
        const pixels = tile.getImageData(0, 0, 24, 24).data;
        const colors = new Set<number>();
        for (let i = 0; i < pixels.length; i += 4)
          colors.add((pixels[i]! << 16) | (pixels[i + 1]! << 8) | pixels[i + 2]!);
        return { name, frame, png: image.toDataURL(), colors: colors.size };
      }),
    };
  });
  const captures = images.map(({ name, frame, colors }) => ({ name, frame, colors }));
  for (const { name, png } of images) {
    await writeFile(info.outputPath(`${name}.png`), Buffer.from(png.split(",")[1]!, "base64"));
  }
  await writeFile(
    info.outputPath("lake-tree-camera.json"),
    JSON.stringify({ frames, inputs, captures }, null, 2),
  );
  return { frames, inputs, captures };
}

function cameraStep(before: Frame, after: Frame) {
  const dot = before.orientation.reduce(
    (sum, axis, index) => sum + axis * after.orientation[index]!,
    0,
  );
  return {
    turn: 2 * Math.acos(Math.min(1, Math.abs(dot))),
    relativeEyeShift: Math.hypot(
      after.eye.x - after.x - (before.eye.x - before.x),
      after.eye.y - after.height - (before.eye.y - before.height),
      after.eye.z - after.z - (before.eye.z - before.z),
    ),
    dt: Math.min(0.12, (after.time - before.time) / 1000),
  };
}

test.use({ viewport: { width: 960, height: 568 } });

for (const { character, label, hero, outfit, player, view } of characters) {
  test(`14 · ${label}在芙蓉湖双向跑过树旁时保持第三人称取景`, async ({ page }, info) => {
    test.setTimeout(100000);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await observeDraw(page);
    await seedSave(page, {
      ...new Game().snapshot(),
      character,
      experiences: [...required.sea],
      player,
      view,
      pitch,
    });
    await page.goto("/?prefetch=0");
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
    await expect(world).toHaveAttribute("data-quality", "high");
    await expect(world).toHaveAttribute("data-hero", hero);
    await expect(world).toHaveAttribute("data-outfit", outfit);
    await expect(page.locator("#hud")).toBeVisible();
    await page.waitForFunction(() => !!window.lakeTreeCamera?.latest?.avatarVisible);
    const initial = await page.evaluate(() => {
      const read = window.lakeTreeCamera!;
      read.recording = true;
      read.frames.push(read.latest!);
      return read.latest!;
    });
    expect(Math.hypot(initial.x - player.x, initial.z - player.z)).toBeLessThan(0.04);

    let evidence: Awaited<ReturnType<typeof saveEvidence>>;
    try {
      const outbound = await strafe(page, "d", player.z - 1.7, trunkZ - 0.55);
      expect(outbound.z).toBeLessThanOrEqual(trunkZ - 0.55);
      const returned = await strafe(page, "a", outbound.z + 0.55, player.z - 1.45);
      expect(Math.hypot(returned.x - player.x, returned.z - player.z)).toBeLessThan(2.2);
    } finally {
      evidence = await saveEvidence(page, info);
    }
    const { frames, inputs, captures } = evidence;
    expect(inputs.map(({ code, down }) => [code, down])).toEqual([
      ["KeyD", true],
      ["ShiftLeft", true],
      ["KeyD", false],
      ["ShiftLeft", false],
      ["KeyA", true],
      ["ShiftLeft", true],
      ["KeyA", false],
      ["ShiftLeft", false],
    ]);
    for (const direction of ["d", "a"] as const) {
      const leg = frames.filter((frame) => frame.direction === direction);
      const walked = leg.some((frame) => !frame.shift && !frame.boosted && frame.speed > 0.1);
      expect(walked, direction).toBe(true);
      const run = leg.filter((frame) => frame.shift && frame.boosted);
      expect(
        run.some((frame) => frame.z < trunkZ - 0.25),
        direction,
      ).toBe(true);
      expect(
        run.some((frame) => frame.z > trunkZ + 0.25),
        direction,
      ).toBe(true);
    }
    expect(captures.map(({ name }) => name)).toEqual(
      expect.arrayContaining(["outbound-at-tree", "return-at-tree"]),
    );
    for (const { name, colors } of captures) expect(colors, name).toBeGreaterThan(24);

    for (const [index, frame] of frames.entries()) {
      const location = `${frame.direction ?? "idle"}, frame ${index}, z=${frame.z.toFixed(2)}`;
      expect(frame.grounded && frame.relocations === initial.relocations, location).toBe(true);
      expect(frame.view, location).toBeCloseTo(view, 8);
      expect(frame.pitch, location).toBeCloseTo(pitch, 8);
      expect(Math.abs(frame.cameraPitch), location).toBeLessThan(pitchLimit);
      expect(frame.avatarVisible, location).toBe(true);
      const inFrame = frame.joints.every(
        ({ x, y, z }) => Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1,
      );
      expect(inFrame, location).toBe(true);
      expect(Math.abs(frame.joints[3]!.x), location).toBeLessThan(0.55);
      const before = frames[index - 1];
      if (!before) continue;
      const { turn, relativeEyeShift, dt } = cameraStep(before, frame);
      expect(turn, location).toBeLessThan(Math.min(0.75, 0.12 + dt * 12));
      expect(relativeEyeShift, location).toBeLessThan(Math.min(2.8, 0.25 + dt * 27));
    }
  });
}
