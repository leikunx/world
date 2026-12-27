import { writeFile } from "node:fs/promises";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import type { Object3D, Scene } from "three";
import { required } from "../../backend-service/characters";
import { isSaveData } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { qualityKey } from "../src/shared/game-quality";
import { seedSave } from "./local-progress";

const hover = {
  player: { x: -556, z: -230.41, yaw: 19.63 },
  view: -3.93032088600328,
  pitch: 0.29544333333292355,
  flightY: 54,
  takeoff: { x: -538.24, z: -245.4, yaw: 16.91 },
};
const equipment = ["Sea · transparent board", "Sea · breakers", "Sea · airborne spray"];

type Phase = "hover" | "right" | "reverse" | "release";
type Proof = "hover" | "right" | "braking" | "left" | "stopping" | "stopped";
type Point = { x: number; z: number };
type Frame = Point & {
  phase: Phase;
  elapsed: number;
  speed: number;
  signed: number;
  hud: number;
  compression: number;
  hip: number[];
  yaw: number;
  view: number;
  pitch: number;
  camera: number[];
  height: number;
  flying: boolean;
  relocations: number;
  inFrame: boolean;
  equipment: string[];
};
type Observation = {
  frames: Frame[];
  edges: Partial<Record<Phase, Point>>;
  proofs: Partial<Record<Proof, { frame: Frame; image: HTMLCanvasElement }>>;
};

declare global {
  interface Window {
    tideReverse?: Observation;
  }
}

async function observeDraw(page: Page) {
  await page.addInitScript((view) => {
    if (location.protocol !== "http:") return;
    const read: Observation = { frames: [], edges: {}, proofs: {} };
    window.tideReverse = read;
    let phase: Phase = "hover";
    let edge = performance.now();
    function mark(next: Phase) {
      const { x, z } = window.game.player;
      read.edges[next] = { x, z };
      edge = performance.now();
      phase = next;
    }
    window.addEventListener(
      "keydown",
      (event) => {
        if (!event.repeat && event.code === "KeyD" && phase === "hover") mark("right");
        if (!event.repeat && event.code === "KeyA" && phase === "right") mark("reverse");
      },
      true,
    );
    window.addEventListener(
      "keyup",
      (event) => {
        if (event.code === "KeyA" && phase === "reverse") mark("release");
      },
      true,
    );

    const devtools = new EventTarget();
    Object.assign(window, { __THREE_DEVTOOLS__: devtools });
    devtools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (!scene?.isScene) return;
      const original = scene.onAfterRender;
      let board: Object3D | undefined;
      let rig: Object3D | undefined;
      let pelvis: Object3D | undefined;
      let anchors: Object3D[] = [];
      scene.onAfterRender = function (...args) {
        original.apply(this, args);
        const [renderer, , camera] = args;
        const game = window.game;
        const motion = game?.boardFlight;
        const canvas = renderer.domElement;
        if (canvas.id !== "world" || !motion || camera !== window.walkCamera) return;
        if (!rig) {
          board = scene.getObjectByName("Sea · transparent board");
          rig = board?.parent?.parent?.children.find((child) => child.getObjectByName("Pelvis"));
          pelvis = rig?.getObjectByName("Pelvis");
          anchors = ["Head", "Boot_L", "Boot_R"].flatMap(
            (name) => rig?.getObjectByName(name) ?? [],
          );
        }
        if (!board?.visible || !board.parent?.visible || !rig?.visible || !pelvis) return;
        const vector = rig.position.clone();
        const { x, z, yaw } = game.player;
        const frame: Frame = {
          x,
          z,
          yaw,
          phase,
          elapsed: performance.now() - edge,
          speed: game.speed,
          signed: motion.vx * Math.cos(view) + motion.vz * Math.sin(view),
          hud: Number(document.getElementById("speed")?.textContent ?? ""),
          compression: motion.compression,
          hip: rig.worldToLocal(pelvis.getWorldPosition(vector.clone())).toArray(),
          view: game.view,
          pitch: game.pitch,
          camera: camera.quaternion.toArray(),
          height: game.height,
          flying: game.flying && !game.falling,
          relocations: game.relocations,
          inFrame:
            anchors.length === 3 &&
            anchors.every((joint) => {
              const point = joint.getWorldPosition(vector).project(camera);
              return Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 1;
            }),
          equipment: board.parent.children.map((child) => child.name),
        };
        read.frames.push(frame);
        if (read.frames.length > 600) read.frames.shift();

        const proof =
          phase === "hover"
            ? "hover"
            : phase === "right" && frame.elapsed >= 820 && frame.signed >= 25.5 && frame.hud === 94
              ? "right"
              : phase === "reverse" &&
                  frame.signed > 0 &&
                  frame.signed < 14 &&
                  frame.compression > 0.6
                ? "braking"
                : phase === "reverse" &&
                    frame.elapsed >= 820 &&
                    frame.signed <= -25.5 &&
                    frame.hud === 94
                  ? "left"
                  : phase === "release" && frame.speed > 2 && frame.speed < 16
                    ? "stopping"
                    : phase === "release" &&
                        frame.elapsed > 450 &&
                        frame.speed < 0.05 &&
                        frame.hud === 0
                      ? "stopped"
                      : undefined;
        if (!proof || read.proofs[proof]) return;
        // The high-quality path composites the screen after the scene pass.
        // Copy that finished frame before the next animation tick.
        queueMicrotask(() => {
          if (read.proofs[proof]) return;
          const image = document.createElement("canvas");
          image.width = canvas.width;
          image.height = canvas.height;
          const context = image.getContext("2d");
          if (!context) return;
          context.drawImage(canvas, 0, 0);
          read.proofs[proof] = { frame, image };
        });
      };
    });
  }, hover.view);
}

async function saveEvidence(page: Page, info: TestInfo) {
  const { frames, edges, proofs } = await page.evaluate(() => {
    const read = window.tideReverse!;
    return {
      frames: read.frames,
      edges: read.edges,
      proofs: Object.entries(read.proofs).map(([name, { frame, image }]) => {
        const sample = new OffscreenCanvas(24, 24).getContext("2d")!;
        sample.drawImage(image, 0, 0, 24, 24);
        const { data } = sample.getImageData(0, 0, 24, 24);
        const colors = new Set<number>();
        for (let i = 0; i < data.length; i += 4)
          colors.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
        return { name, frame, image: image.toDataURL(), colors: colors.size };
      }),
    };
  });
  for (const { name, image, colors } of proofs) {
    expect(colors, name).toBeGreaterThan(24);
    await writeFile(info.outputPath(`${name}.png`), Buffer.from(image.split(",")[1]!, "base64"));
  }
  const evidence = proofs.map(({ name, frame }) => ({ name, frame }));
  await writeFile(
    info.outputPath("tide-reversal.json"),
    JSON.stringify({ frames, edges, evidence }, null, 2),
  );
  return { frames, edges, evidence };
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (from: number, to: number) =>
  Math.abs(Math.atan2(Math.sin(to - from), Math.cos(to - from)));
function cameraTurn(from: Frame, to: Frame) {
  const dot = from.camera.reduce((sum, axis, index) => sum + axis * to.camera[index]!, 0);
  return 2 * Math.acos(Math.min(1, Math.abs(dot)));
}

test.use({ viewport: { width: 960, height: 568 }, deviceScaleFactor: 2 });

for (const [character, label, hero, outfit] of [
  ["linyu", "林屿", "Linyu", "薄荷"],
  ["zhiqing", "夏知晴", "Zhiqing", "海盐"],
] as const) {
  test(`13-A ${label}在芙蓉湖 54 米处反打先减速，松手停稳`, async ({ page }, info) => {
    test.setTimeout(85000);
    await observeDraw(page);
    await page.addInitScript((key) => {
      if (location.protocol !== "http:") return;
      localStorage.setItem(key, "high");
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    }, qualityKey);
    const seed = { ...new Game().snapshot(), ...hover, character, experiences: [...required.sea] };
    expect(isSaveData(seed)).toBe(true);
    await seedSave(page, seed);
    await page.goto("/?prefetch=0");
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-quality", "high");
    await expect(world).toHaveAttribute("data-hero", hero);
    await expect(world).toHaveAttribute("data-outfit", outfit);
    await expect(world).toHaveAttribute("data-travel", "jet");
    await expect(page.locator("#english")).toContainText(/浪板.*高度 54 m/);
    await page.waitForFunction(() => !!window.tideReverse?.proofs.hover);

    await page.keyboard.down("d");
    try {
      await page.waitForFunction(() => !!window.tideReverse?.proofs.right);
    } finally {
      await page.keyboard.up("d");
    }
    await page.keyboard.down("a");
    try {
      await page.waitForFunction(() => !!window.tideReverse?.proofs.left);
    } finally {
      await page.keyboard.up("a");
    }
    await page.waitForFunction(() => !!window.tideReverse?.proofs.stopped);
    await expect(page.locator("#speed")).toHaveText("0");
    await page.screenshot({ path: info.outputPath("stopped-with-hud.png") });

    const { frames, edges, evidence } = await saveEvidence(page, info);
    expect(evidence.map(({ name }) => name).sort()).toEqual([
      "braking",
      "hover",
      "left",
      "right",
      "stopped",
      "stopping",
    ]);
    const still = evidence.find(({ name }) => name === "hover")!.frame;
    const right = evidence.find(({ name }) => name === "right")!.frame;
    const brake = evidence.find(({ name }) => name === "braking")?.frame;
    const left = evidence.find(({ name }) => name === "left")!.frame;
    const reverse = frames.filter((frame) => frame.phase === "reverse");
    const switched = reverse.find((frame) => frame.signed < -0.3);
    const stopped = frames.find((frame) => frame.phase === "release" && frame.speed < 0.05);
    expect(distance(still, hover.player)).toBeLessThan(0.05);
    expect(brake).toBeDefined();
    expect(brake!.hip[1]).toBeLessThan(right.hip[1]! - 0.015);
    expect(brake!.hip[2]).toBeLessThan(right.hip[2]! - 0.025);
    expect(switched).toBeDefined();
    expect(switched!.elapsed).toBeGreaterThan(145);
    expect(switched!.elapsed).toBeLessThan(440);
    expect(Math.min(...reverse.map((frame) => Math.abs(frame.signed)))).toBeLessThan(4);
    expect(reverse.some((frame) => frame.hud >= 12 && frame.hud <= 82)).toBe(true);
    expect(distance(right, edges.right!)).toBeGreaterThan(14);
    expect(distance(left, edges.reverse!)).toBeGreaterThan(7);
    expect(turn(right.yaw, left.yaw)).toBeGreaterThan(2.65);
    expect(stopped).toBeDefined();
    expect(stopped!.elapsed).toBeLessThan(370);
    expect(distance(stopped!, edges.release!)).toBeGreaterThan(0.8);
    expect(distance(stopped!, edges.release!)).toBeLessThan(3.5);
    expect(distance(stopped!, frames.at(-1)!)).toBeLessThan(0.02);
    expect(frames.every((frame) => frame.flying && frame.relocations === still.relocations)).toBe(
      true,
    );
    expect(Math.max(...frames.map((frame) => Math.abs(frame.height - hover.flightY)))).toBeLessThan(
      0.1,
    );
    expect(Math.max(...frames.map((frame) => turn(frame.view, hover.view)))).toBeLessThan(0.02);
    expect(Math.max(...frames.map((frame) => Math.abs(frame.pitch - hover.pitch)))).toBeLessThan(
      0.02,
    );
    expect(Math.max(...frames.map((frame) => cameraTurn(still, frame)))).toBeLessThan(0.3);
    for (const { frame } of evidence) {
      expect(frame.inFrame).toBe(true);
      expect(frame.equipment).toEqual(equipment);
    }
    expect(await page.pageErrors()).toEqual([]);
  });
}
