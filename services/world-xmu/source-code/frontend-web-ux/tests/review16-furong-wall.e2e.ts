import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type {
  Color as ThreeColor,
  InstancedMesh,
  Material,
  Mesh,
  PerspectiveCamera,
  Scene,
} from "three";
import { Game } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { frameAt } from "../src/pages/home/lot-kit";
import { bayWidth, frontagePlan } from "../src/pages/home/porch-plan";
import { seedSave, stored } from "./local-progress";

const releaseURL = process.env.WORLD_XMU_TEST_RELEASE_URL;
const detailPart = /\/assets\/siming-detail-[a-f0-9]{16}\.bin$/;
const probeModule = "/__playwright/p361-three.core.js";
const id = 560033608;
const start = { x: -208.26, z: -94.64, yaw: -14.3 };
const view = 1.345364765263116;
const pitch = -0.295;
// Survey depth of the assembled district plinth measured from the OSM edge.
const plinthDepth = 1.69;
const viewport = { width: 920, height: 544 };
const face = frontagePlan(map.buildings.find(([way]) => way === id)![2], bayWidth(id), id)[0]!;
const { x, z, yaw, door } = face;
const at = frameAt(x, z, yaw);
const depth = ({ x: px, z: pz }: { x: number; z: number }) =>
  (px - x) * Math.sin(yaw) + (pz - z) * Math.cos(yaw);
const probes = [20.35, 20.82, 21.15].flatMap((y) =>
  [-0.7, 0, 0.7].map((offset) => {
    const [x, z] = at(door + offset, 0);
    return [x, y, z] as const;
  }),
);

type RenderedWorld = {
  scene: Scene;
  camera: PerspectiveCamera;
  phase: string;
  drawnAt: number;
};

declare global {
  interface Window {
    p361Frame?: RenderedWorld;
  }
}

async function observeWorld(page: Page) {
  await page.addInitScript(() => {
    const devtools = new EventTarget();
    Object.assign(window, { __THREE_DEVTOOLS__: devtools });
    devtools.addEventListener("observe", (event) => {
      const scene = (event as CustomEvent<Scene>).detail;
      if (!scene?.isScene) return;
      const afterRender = scene.onAfterRender;
      scene.onAfterRender = function (...args) {
        afterRender.apply(this, args);
        const [renderer, , camera] = args;
        const world = renderer.domElement;
        if (world.id === "world" && (camera as PerspectiveCamera).isPerspectiveCamera) {
          window.p361Frame = {
            scene,
            camera: camera as PerspectiveCamera,
            phase: world.dataset.buildings ?? "",
            drawnAt: performance.now(),
          };
        }
      };
    });
  });
}

async function photograph(page: Page, info: TestInfo, name: string, phase: "local" | "ready") {
  await page.waitForFunction((phase) => window.p361Frame?.phase === phase, phase);
  const frame = await page.evaluate(
    async ({ module, probes, face }) => {
      const { Box3, Color, Raycaster, Vector3 }: typeof import("three") = await import(module);
      const { scene, camera, phase, drawnAt } = window.p361Frame!;
      const direction = camera.getWorldDirection(new Vector3());
      const meshes: Mesh[] = [];
      const bounds = new Box3();
      // Restrict raycasts to batches reaching the former entrance. Exclude the
      // avatar and the foreground via the ray's near distance below.
      const area = new Box3(new Vector3(-197, 19, -99), new Vector3(-190, 23, -92));
      scene.traverseVisible((object) => {
        const mesh = object as Mesh;
        if (
          mesh.isMesh &&
          mesh.layers.test(camera.layers) &&
          bounds.setFromObject(mesh).intersectsBox(area)
        )
          meshes.push(mesh);
      });
      const hits = probes.map(([x, y, z]) => {
        const endpoint = new Vector3(x, y, z);
        const screen = endpoint.clone().project(camera);
        const ray = endpoint.clone().sub(camera.position);
        const distance = ray.length();
        const hit = new Raycaster(
          camera.position,
          ray.normalize(),
          distance - 2.3,
          distance + 1.5,
        ).intersectObjects(meshes, false)[0];
        if (!hit) return null;
        const mesh = hit.object as Mesh;
        const material = (
          Array.isArray(mesh.material) ? mesh.material[hit.face?.materialIndex ?? 0] : mesh.material
        ) as Material & { color?: ThreeColor };
        const tint = new Color();
        const instance = mesh as InstancedMesh;
        if (hit.instanceId !== undefined && instance.instanceColor)
          instance.getColorAt(hit.instanceId, tint);
        else if (material.color) tint.copy(material.color);
        const p = hit.point;
        return {
          depth: (p.x - face.x) * Math.sin(face.yaw) + (p.z - face.z) * Math.cos(face.yaw),
          tint: tint.getHexString(),
          opacity: material.opacity,
          point: p.toArray(),
          screen: screen.toArray(),
        };
      });
      return {
        phase,
        elapsed: performance.now() - performance.getEntriesByName("xmu-playable")[0]!.startTime,
        drawnAt,
        position: camera.position.toArray(),
        quaternion: camera.quaternion.toArray(),
        heading: Math.atan2(direction.x, -direction.z),
        vertical: Math.asin(direction.y),
        fov: camera.fov,
        hits,
      };
    },
    { module: probeModule, probes, face },
  );
  const record = { ...frame, save: (await stored(page))?.state?.player };
  await info.attach(name + "-camera", {
    body: JSON.stringify(record, null, 2),
    contentType: "application/json",
  });
  await page.screenshot({ path: info.outputPath(name + ".png") });
  expect(record.save).toMatchObject({ x: start.x, z: start.z });
  expect(Math.abs(frame.heading - view), name).toBeLessThan(0.12);
  const wallDepths = frame.hits.map((hit) => {
    expect(hit, name).not.toBeNull();
    expect(Math.max(...hit!.screen.map(Math.abs)), name).toBeLessThan(1);
    expect(hit!.opacity, name).toBe(1);
    expect(Math.abs(hit!.depth - plinthDepth), name).toBeLessThan(0.18);
    // The old dark, blue-grey porch panel was outside the solid plinth.
    expect(["1e3038", "222323"], name).not.toContain(hit!.tint);
    return hit!.depth;
  });
  expect(Math.max(...wallDepths) - Math.min(...wallDepths), name).toBeLessThan(0.42);
  return frame;
}

async function savePosition(page: Page) {
  await page.locator("#pause").click();
  const revision = (await stored(page))!.revision;
  await page.locator("#save").click();
  await expect.poll(async () => (await stored(page))?.revision).toBeGreaterThan(revision);
  return (await stored(page))!.state!;
}

async function walk(page: Page, seconds: number) {
  // Walking continuously for a rendered interval lets the normal movement
  // solver press against the wall. Pause and save to read the actual pawn.
  await page.keyboard.down("w");
  try {
    const until = await page.evaluate((duration) => performance.now() + duration, seconds * 1000);
    await page.waitForFunction((until) => performance.now() >= until, until);
  } finally {
    await page.keyboard.up("w");
  }
  return savePosition(page);
}

function waitSincePlayable(page: Page, delay: number) {
  return page.waitForFunction(
    (delay) =>
      performance.now() - performance.getEntriesByName("xmu-playable")[0]!.startTime >= delay,
    delay,
    { timeout: delay + 5000 },
  );
}

test.use({ viewport, serviceWorkers: "block" });

test("R16 P361 keeps the west wall through saved-position district replacement", async ({
  page,
}, info) => {
  test.skip(!releaseURL, "Pass WORLD_XMU_TEST_RELEASE_URL for the packed preview");
  test.setTimeout(145000);
  const url = new URL(releaseURL!);
  expect(["127.0.0.1", "localhost", "[::1]"]).toContain(url.hostname);
  const require = createRequire(import.meta.url);
  const core = join(dirname(require.resolve("three")), "three.core.js");
  await page.route(
    (url) => url.pathname === probeModule,
    (route) => route.fulfill({ path: core, contentType: "text/javascript" }),
  );
  await page.addInitScript(() => {
    localStorage.setItem("siming.nickname.v1", "厦园同学");
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await seedSave(page, { ...new Game().snapshot(), player: start, view, pitch, daylight: 0 });
  await observeWorld(page);
  // Start with a saved profile and reload it. Holding the detailed transfer
  // guarantees there is a frame from the opening area during the reload.
  let requests = 0;
  const hold = Promise.withResolvers<void>();
  await page.route(detailPart, async (route) => {
    requests++;
    await hold.promise;
    await route.continue();
  });
  const world = page.locator("#world");
  const playable = () =>
    page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length === 1);
  try {
    await page.goto(url.href, { waitUntil: "domcontentloaded" });
    await playable();
    requests = 0;
    await page.reload({ waitUntil: "domcontentloaded" });
    await playable();
    await expect(world).toHaveAttribute("data-travel", "walk");
    await expect(world).toHaveAttribute("data-buildings", "local");
    const first = await photograph(page, info, "01-opening-area", "local");
    await waitSincePlayable(page, 2400);
    await photograph(page, info, "02-delayed-opening-area", "local");
    await expect.poll(() => requests).toBeGreaterThan(0);
    hold.resolve();
    await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 65000 });
    const detail = await photograph(page, info, "03-full-district", "ready");
    await waitSincePlayable(page, 40000);
    const settled = await photograph(page, info, "04-settled-40s", "ready");
    expect(Math.hypot(...settled.position.map((n, i) => n - detail.position[i]!))).toBeLessThan(
      0.1,
    );
    expect(Math.hypot(...settled.position.map((n, i) => n - first.position[i]!))).toBeLessThan(0.5);
    const before = await savePosition(page);
    expect(before.player).toEqual(start);
    expect(before.view).toBeCloseTo(view, 5);
    expect(before.pitch).toBeCloseTo(pitch, 5);
    await page.locator("#resume").click();
    const reached = await walk(page, 10);
    expect(depth(reached.player)).toBeGreaterThanOrEqual(plinthDepth);
    expect(depth(reached.player)).toBeLessThan(2.5);
    expect(Math.hypot(reached.player.x - start.x, reached.player.z - start.z)).toBeGreaterThan(8);
    await page.locator("#resume").click();
    const blocked = await walk(page, 1.1);
    expect(
      Math.hypot(blocked.player.x - reached.player.x, blocked.player.z - reached.player.z),
    ).toBeLessThan(0.6);
    await page.locator("#resume").click();
    await page.screenshot({ path: info.outputPath("05-wall-after-walk.png") });
    await info.attach("walk-positions", {
      body: JSON.stringify(
        { before: before.player, reached: reached.player, blocked: blocked.player },
        null,
        2,
      ),
      contentType: "application/json",
    });
    await expect(world).toHaveAttribute("data-travel", "walk");
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
    await page.locator("#birdSearch").fill("33608");
    await page.locator(`#birdList button[data-key="osm-${id}"]`).click();
    await expect(page.locator("#birdKind")).toContainText("楼外记录");
    await expect(page.locator("#birdAlias")).toContainText("楼名及入口待核");
    await expect(page.locator("#birdName")).toContainText("高挡墙外");
  } finally {
    hold.resolve();
  }
});
