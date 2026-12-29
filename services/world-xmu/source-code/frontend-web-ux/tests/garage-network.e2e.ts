import { expect, test, type Page } from "@playwright/test";
import type { Mesh, Scene, InstancedMesh, MeshBasicMaterial } from "three";
import type { Down, Motion, Up } from "@libraries/xmu-multiplayer/protocol";
import { carEditions, type CarModel } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { cars } from "../src/pages/home/cars";
import { seedSave } from "./local-progress";

declare global {
  interface Window {
    garageScenes?: Set<Scene>;
    garageLights?: { ms: number; color: number }[];
  }
}

async function observe(p: Page) {
  const sent: Motion[] = [];
  const received: number[] = [];
  p.on("websocket", (ws) => {
    if (new URL(ws.url()).pathname !== "/api/campus/live") return;
    ws.on("framereceived", ({ payload }) => {
      const m: Down = JSON.parse(String(payload));
      if (m.type === "steps") for (const step of m.updates) received.push(step[5]);
      if (m.type === "peers") for (const actor of m.actors) received.push(actor.speed);
    });
    ws.on("framesent", ({ payload }) => {
      const m: Up = JSON.parse(String(payload));
      if (m.type === "move") sent.push(m.pose);
    });
  });
  await p.addInitScript(() => {
    const scenes = new Set<Scene>(),
      devtools = new EventTarget();
    devtools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (scene?.isScene) scenes.add(scene);
    });
    Object.assign(window, { __THREE_DEVTOOLS__: devtools, garageScenes: scenes });
  });
  return { sent, received };
}

// Record transient changes even when the driver releases the throttle
// between two corresponding movement packets on the viewer.
async function watchLights(p: Page) {
  await p.evaluate(() => {
    for (const scene of window.garageScenes ?? []) {
      const car = scene.children.find((c) => c.name.startsWith("Visitor "));
      const lamp = car?.getObjectByName("Stop lights") as Mesh | undefined;
      if (!lamp) continue;
      const start = performance.now();
      const changes: { ms: number; color: number }[] = [];
      window.garageLights = changes;
      const sample = () => {
        const color = (lamp.material as MeshBasicMaterial).color.getHex();
        const ms = Math.round(performance.now() - start);
        if (color !== changes.at(-1)?.color) changes.push({ ms, color });
        if (ms < 8000 && changes.length < 3 && window.garageLights === changes)
          requestAnimationFrame(sample);
      };
      sample();
      return;
    }
    throw new Error("Visitor car has no brake lights");
  });
}

function inspect(p: Page, remote = true) {
  return p.evaluate((remote) => {
    for (const scene of window.garageScenes ?? []) {
      const root = scene.children.find((c) =>
        remote
          ? c.name.startsWith("Visitor ")
          : c.visible && c.children.some((m) => m.name === "Sprung chassis"),
      );
      if (!root) continue;
      const shell = remote ? root.children[0] : root;
      if (!shell) continue;
      const at = window.walkCamera;
      const aim = root.position.clone();
      aim.y += 0.78;
      aim.project(at);
      const paint =
        shell.getObjectByName("Coachwork") ??
        shell.getObjectByName("Shark blue body") ??
        shell.getObjectByName("Sculpted body");
      const geo = (paint as Mesh | undefined)?.geometry;
      const pos = geo?.getAttribute("position");
      const fingerprint: number[] = [];
      if (pos)
        for (let i = 0; i < 27; i++) {
          const n = Math.floor((i * pos.count) / 27);
          fingerprint.push(pos.getX(n), pos.getY(n), pos.getZ(n));
        }
      const wheels = (shell.getObjectByName("Road wheels") ??
        shell.getObjectByName("Sport tires")) as InstancedMesh | undefined;
      const brakes = shell.getObjectByName("Stop lights") as Mesh | undefined;
      return {
        roll: wheels ? Array.from(wheels.instanceMatrix.array.slice(32, 44)) : [],
        lights: brakes ? (brakes.material as MeshBasicMaterial).color.getHex() : 0,
        model: shell.name,
        ready: !!shell.getObjectByName("Sprung chassis"),
        shown:
          root.visible &&
          shell.visible &&
          Math.abs(aim.x) < 1 &&
          Math.abs(aim.y) < 1 &&
          Math.abs(aim.z) < 1,
        count: root.children.length,
        vertices: pos?.count ?? 0,
        fingerprint,
        x: root.position.x,
        z: root.position.z,
        yaw: root.rotation.y,
      };
    }
    return null;
  }, remote);
}

async function choose(p: Page, id: CarModel) {
  const world = p.locator("#world");
  if ((await world.getAttribute("data-car-model")) === id) return;
  await p.locator("#garageOpen").click();
  await p.locator(`#garage [data-car="${id}"]`).click();
  await p.locator("#garage .take").click();
  await expect(world).toHaveAttribute("data-car-model", id);
}

const name = (id: CarModel) =>
  id === "gt3" ? "Porsche 911 GT3" : id === "electric" ? "Electric sports coupe" : cars[id].label;
async function seen(driver: Page, viewer: Page, id: CarModel) {
  await expect
    .poll(
      async () => {
        const r = await inspect(viewer);
        return r && [r.shown, r.model, r.count];
      },
      { timeout: 18000 },
    )
    .toEqual([true, name(id), 1]);
  const here = await inspect(driver, false);
  expect(here?.model).toBe(name(id));
  await expect
    .poll(
      async () => {
        const r = await inspect(viewer);
        if (!r || !here) return Infinity;
        return Math.hypot(
          r.x - here.x,
          r.z - here.z,
          Math.sin(r.yaw - here.yaw),
          1 - Math.cos(r.yaw - here.yaw),
        );
      },
      { timeout: 6000 },
    )
    .toBeLessThan(0.09);
  // Use the settled pose as the next input's starting point. During
  // boarding a car can still be sliding from the foot position.
  const there = await inspect(viewer);
  expect(there?.vertices).toBe(here?.vertices);
  expect(there?.fingerprint).toEqual(here?.fingerprint);
  expect(there!.vertices).toBeGreaterThan(1000);
  expect(there!.fingerprint).toHaveLength(81);
  console.log("peer", id, there?.vertices, there?.shown);
  return there!;
}

test("two local clients see the selected body, motion and dismount, including reconnect and reversed roles", async ({
  browser,
  page,
  baseURL,
}, info) => {
  const all = process.env.XMU_GARAGE_ALL === "1";
  test.setTimeout(all ? 300000 : 150000);
  const guest = await browser.newPage({ baseURL, viewport: { width: 1080, height: 648 } });
  try {
    const a = await observe(page),
      b = await observe(guest);
    const seed = new Game().snapshot();
    // Park beyond the other visitor's bay so a duplicated local car cannot
    // make a missing peer appear to pass the visual test.
    seed.car = { x: -751.64, z: -511.22, yaw: 1.972 };
    seed.player = { x: -754.15, z: -507.33, yaw: -0.664 };
    seed.view = seed.player.yaw;
    await seedSave(guest, seed);
    for (const p of [page, guest]) {
      await p.goto("/?prefetch=0&quality=balanced");
      await expect(p.locator("#onlineOpen.connected")).toBeVisible({ timeout: 22000 });
      await expect(p.locator("#garageOpen")).toBeVisible({ timeout: 15000 });
    }
    await expect(page.locator("#onlineOpen")).toContainText("2 在线");
    const fingerprints = new Map<CarModel, number[]>();
    async function show(
      driver: Page,
      viewer: Page,
      id: CarModel,
      client: Awaited<ReturnType<typeof observe>>,
      reload = false,
      move = false,
    ) {
      await choose(driver, id);
      const log = client.sent;
      const begin = log.length;
      await driver.keyboard.press("e");
      await expect(driver.locator("#world")).toHaveAttribute("data-travel", "car");
      await expect
        .poll(
          () =>
            log
              .slice(begin)
              .some(
                (m) =>
                  m.mode === "car" &&
                  m.electric === (id === "electric") &&
                  m.edition ===
                    (id === "gt3" || id === "electric" ? undefined : carEditions.indexOf(id) + 1),
              ),
          { timeout: 9000 },
        )
        .toBe(true);
      const body = await seen(driver, viewer, id);
      fingerprints.set(id, body.fingerprint);
      if (reload) {
        await viewer.reload();
        await expect(viewer.locator("#onlineOpen.connected")).toBeVisible({ timeout: 22000 });
        await seen(driver, viewer, id);
      }
      if (id === "astrag" || id === "solis") {
        await viewer.keyboard.press("v");
        try {
          await viewer.waitForFunction(() => window.game.roomView, undefined, { timeout: 3500 });
          await viewer.evaluate(
            () =>
              new Promise<void>((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
              ),
          );
          await viewer.screenshot({
            path: info.outputPath((viewer === guest ? "guest-" : "host-") + id + ".png"),
          });
        } finally {
          await viewer.keyboard.press("v");
        }
      }
      if (move) {
        const other = client === a ? b : a;
        const from = other.received.length;
        const lit = (await inspect(driver, false))!.lights;
        expect(lit).toBeGreaterThan(0);
        expect(body.lights).toBe(lit);
        await watchLights(viewer);
        await driver.keyboard.down("w");
        try {
          await driver.waitForFunction(
            ({ x, z }) => Math.hypot(window.game.car.x - x, window.game.car.z - z) > 0.8,
            { x: body.x, z: body.z },
            { timeout: 5000 },
          );
        } finally {
          await driver.keyboard.up("w");
        }
        await driver.keyboard.down("Space");
        try {
          await driver.waitForFunction(() => window.game.speed === 0, undefined, { timeout: 5000 });
        } finally {
          await driver.keyboard.up("Space");
        }
        await expect
          .poll(async () => {
            const r = await inspect(viewer);
            return r ? Math.hypot(r.x - body.x, r.z - body.z) : 0;
          })
          .toBeGreaterThan(0.72);
        const after = await seen(driver, viewer, id);
        expect(after.roll.length).toBe(12);
        expect(after.roll).not.toEqual(body.roll);
        // Coordinates can be within 9 cm even before the 5 Hz stop
        // message arrives. Check the speed and the actual light change.
        await expect
          .poll(() => {
            const speeds = other.received.slice(from);
            return speeds.some((speed) => speed > 0) && speeds.at(-1) === 0;
          })
          .toBe(true);
        await expect.poll(async () => (await inspect(viewer))?.lights).toBe(lit);
        expect((await inspect(driver, false))?.lights).toBe(lit);
        await expect.poll(() => viewer.evaluate(() => window.garageLights?.length)).toBe(3);
        const lights = await viewer.evaluate(() => window.garageLights!);
        console.log(
          "peer brake",
          id,
          JSON.stringify({ speeds: other.received.slice(from), lights }),
        );
        expect(lights[0]!.color).toBe(lit);
        expect(lights[1]!.color).not.toBe(lit);
        expect(lights[2]!.color).toBe(lit);
      }
      await driver.keyboard.press("e");
      await expect(driver.locator("#world")).toHaveAttribute("data-travel", "walk");
      await expect
        .poll(
          async () => {
            const r = await inspect(viewer);
            return r && [r.ready, r.count];
          },
          { timeout: 15000 },
        )
        .toEqual([false, 1]);
      await expect(driver.locator("#garageOpen")).toBeVisible();
    }
    const additions = all ? carEditions : (["astrag", "solis"] as const);
    for (const id of ["gt3", ...additions, "electric", "astrag"] as const)
      await show(page, guest, id, a, id === "solis", id === "gt3");
    expect(new Set(Array.from(fingerprints.values(), (xs) => xs.join(","))).size).toBe(
      additions.length + 2,
    );
    expect(fingerprints.get("astrag")).not.toEqual(fingerprints.get("solis"));
    await show(guest, page, "solis", b);
    await show(guest, page, "astrag", b, false, true);
    for (const p of [page, guest]) expect(await p.pageErrors()).toEqual([]);
  } finally {
    await guest.close();
  }
});
