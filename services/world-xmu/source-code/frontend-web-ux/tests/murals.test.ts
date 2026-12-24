import { expect, test } from "bun:test";
import { Matrix4, Vector3, Box3, InstancedMesh } from "three";
import { tunnelFittings } from "../src/pages/home/tunnel-fittings";
import { Game } from "../src/pages/home/game";
import { guideEntries, walkFromScene } from "../src/pages/home/scene-guide";
import {
  boreLength,
  borePoint,
  boreRadius,
  boreStation,
  muralY,
  wallPoint,
} from "../src/pages/home/mural-space";
import { dragonBoat, murals, muralImage } from "../src/pages/home/mural-catalog";
import { muralSurface } from "../src/pages/home/furong-art";
import { muralFocus, muralTour } from "../src/pages/home/mural-tour";
import { inPassage, tunnelFloor, tunnelYaw } from "../src/pages/home/relief";
import { studies, wallBands } from "../src/pages/home/mural-bands";
import { muralCache, stripImage } from "../src/pages/home/mural-loader";

test("one hundred individual native wall works with unique artwork and smaller distance textures", async () => {
  expect(murals).toHaveLength(100);
  expect(new Set(murals.map((m) => m.title)).size).toBe(100);
  expect(new Set(murals.map((m) => m.number)).size).toBe(100);
  const hashes = new Set<string>();
  for (const m of murals) {
    const assets = await Promise.all(
      [true, false].map((full) =>
        Bun.file(new URL("../public" + muralImage(m.number, full), import.meta.url)).bytes(),
      ),
    );
    for (const bytes of assets) {
      expect(bytes.byteLength).toBeLessThan(100000);
      expect(new TextDecoder().decode(bytes.slice(8, 12))).toBe("WEBP");
      hashes.add(new Bun.CryptoHasher("sha256").update(bytes).digest("hex"));
    }
    expect(assets[1]!.length).toBeLessThan(assets[0]!.length);
  }
  expect(hashes.size).toBe(200);
});

test("no overlapping panels, inverted UVs, floating corners or backs turned to the walker", () => {
  for (const side of [-1, 1]) {
    let end = 0;
    const normal = new Vector3(-side * Math.sin(tunnelYaw), 0, -side * Math.cos(tunnelYaw));
    const right = new Vector3(-side * Math.cos(tunnelYaw), 0, side * Math.sin(tunnelYaw));
    for (const { art } of wallBands.filter(({ art }) => art.side === side)) {
      expect(art.station - art.width / 2 - end).toBeGreaterThan(0.2);
      end = art.station + art.width / 2;
      expect(end).toBeLessThan(boreLength);
      const shape = muralSurface(art);
      const p = shape.attributes.position!;
      const uv = shape.attributes.uv!;
      expect(p.count).toBeGreaterThan(8);
      const indices = shape.index!;
      for (let i = 0; i < indices.count; i += 3) {
        const a = new Vector3().fromBufferAttribute(p, indices.getX(i));
        const b = new Vector3().fromBufferAttribute(p, indices.getX(i + 1));
        const c = new Vector3().fromBufferAttribute(p, indices.getX(i + 2));
        const n = b.sub(a).cross(c.sub(a)).normalize();
        expect(n.dot(normal)).toBeGreaterThan(0.89);
      }
      const origin = new Vector3(...borePoint(art.station, 0, 0));
      for (let i = 0; i < p.count; i++) {
        const vertex = new Vector3().fromBufferAttribute(p, i).sub(origin);
        expect(vertex.dot(right)).toBeCloseTo((uv.getX(i) - 0.5) * art.width, 3);
        expect(vertex.y).toBeCloseTo(muralY + (uv.getY(i) - 0.5) * art.height, 4);
        expect(vertex.dot(normal)).toBeCloseTo(0.013 - boreRadius(vertex.y), 3);
      }
    }
  }
});

test("every guide lens starts walking underground at the same station, also after a save", () => {
  expect(guideEntries.get("scene-furong-murals")!.entry).toBe(muralTour);
  expect(muralTour.views.length).toBe(104);
  const game = new Game();
  const seen = new Set<number>();
  for (let i = 0; i < muralTour.views.length; i++) {
    const [point, yaw, pitch] = walkFromScene(muralTour, i);
    const [x, , z] = muralTour.views[i]!;
    expect(point).toEqual({ x, z });
    expect(inPassage(x, z)).toBe(true);
    expect(game.teleport(point, yaw, pitch)).toBe(true);
    expect(game.underground).toBe(true);
    expect(game.height).toBeCloseTo(tunnelFloor, 3);
    expect(game.player.x).toBeCloseTo(point.x, 4);
    expect(game.player.z).toBeCloseTo(point.z, 4);
    game.restore(game.snapshot());
    expect(game.underground).toBe(true);
    expect(game.height).toBeCloseTo(tunnelFloor, 3);
    if (i >= 100) continue;
    const n = muralFocus(i);
    const art = murals[n - 1]!;
    expect(muralTour.chapters![i]!.name).toBe(art.title);
    expect(boreStation(x, z)).toBeCloseTo(art.station, 4);
    seen.add(n);
  }
  expect(seen.size).toBe(100);
});

test("at the midpoint the boat falls on screen right to Haiyun and on screen left to Furong", () => {
  expect(muralFocus(0)).toBe(dragonBoat.number);
  expect(dragonBoat.station).toBeCloseTo(boreLength / 2, 6);
  const boat = new Vector3(...wallPoint(dragonBoat, 0.5, muralY));
  expect(boat.x).toBeGreaterThan(303.5);
  expect(boat.z).toBeGreaterThan(-151.6);
  for (const i of [100, 101]) {
    const [x, y, z, tx, ty, tz] = muralTour.views[i]!;
    const eye = new Vector3(x, y, z);
    const frame = new Matrix4()
      .lookAt(eye, new Vector3(tx, ty, tz), new Vector3(0, 1, 0))
      .setPosition(eye)
      .invert();
    const p = boat.clone().applyMatrix4(frame);
    expect(p.z).toBeLessThan(-6);
    expect(Math.sign(p.x)).toBe(i === 100 ? 1 : -1);
  }
});

test("rapid changes retire stale reads and distinct detail and distance assets have bounded eviction", async () => {
  const calls: string[] = [];
  const done: Array<() => void> = [];
  const freed: number[] = [];
  let dropped = 0;
  const cache = muralCache(
    (im) => im.width,
    (id) => freed.push(id),
    () => {},
    (path, signal) => {
      const width = calls.push(path);
      signal.addEventListener("abort", () => dropped++);
      return new Promise((resolve) => done.push(() => resolve({ width } as HTMLImageElement)));
    },
  );
  const want = (number: number, full = true) => [{ number, full }];
  expect(cache.schedule(want(1))).toBe("loading");
  cache.schedule(want(1));
  expect(calls.length).toBe(1);
  cache.schedule(want(2));
  expect(dropped).toBe(1);
  done[0]!();
  done[1]!();
  await Bun.sleep(0);
  expect(cache.get(want(1)[0]!)).toBeUndefined();
  expect(cache.schedule(want(2))).toBe("ready");
  for (let n = 3; n <= 15; n++) {
    cache.schedule(want(n));
    done.at(-1)!();
    await Bun.sleep(0);
  }
  cache.schedule([]);
  expect(freed.length).toBe(8);
  expect(cache.get(want(15)[0]!)).toBe(15);
  expect(cache.get(want(15, false)[0]!)).toBeUndefined();
});

test("the folding gate sits on the left after the first paintings, with a clear lane through both collars", () => {
  const group = tunnelFittings();
  group.updateMatrixWorld();
  const gate = group.getObjectByName("西口黑门与拱肋");
  expect(gate).toBeInstanceOf(InstancedMesh);
  if (!(gate instanceof InstancedMesh)) throw new Error("Missing west gate");
  const matrix = new Matrix4();
  let found = 0;
  for (let i = 0; i < gate.count; i++) {
    gate.getMatrixAt(i, matrix);
    const bounds = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5)).applyMatrix4(
      matrix,
    );
    if (bounds.min.y < 2.6)
      expect(Math.min(Math.abs(bounds.min.z), Math.abs(bounds.max.z))).toBeGreaterThan(3.45);
    const size = bounds.getSize(new Vector3());
    if (size.x < 3.5 || size.y < 2.4) continue;
    const centre = bounds.getCenter(new Vector3());
    expect(centre.z).toBeLessThan(-3.7);
    const world = centre.applyMatrix4(group.matrixWorld);
    expect(boreStation(world.x, world.z)).toBeCloseTo(30, 5);
    expect(world.z).toBeLessThan(borePoint(30, 0, 0)[2]);
    found++;
  }
  expect(found).toBe(1);
  for (const { art: m } of wallBands) {
    expect(Math.abs(m.station - 30) - m.width / 2).toBeGreaterThan(2.11);
  }
});

test("walking reuses the right study in every distance tile, without counting extra panels as tour views", async () => {
  const root = new URL("../../../test/dataset/287-芙蓉隧道（西口与内部）/", import.meta.url);
  const { 画面: records, 远景: pages } = await Bun.file(
    new URL("03-建筑结构/沿线画面.json", root),
  ).json();
  const { 来源: sources } = await Bun.file(new URL("01-真实资料/沿线图源.json", root)).json();
  expect(studies).toHaveLength(132);
  expect(records).toHaveLength(studies.length);
  expect(wallBands).toHaveLength(murals.length + studies.length);
  const used = new Set<number>();
  async function check(path: string, digest: string) {
    const bytes = await Bun.file(new URL("../public" + path, import.meta.url)).bytes();
    expect(bytes.length).toBeLessThan(100000);
    expect(new Bun.CryptoHasher("sha256").update(bytes).digest("hex")).toBe(digest);
  }
  for (const [i, row] of studies.entries()) {
    const info = records[i];
    expect(info.编号).toBe(row.number);
    expect(info.画面).toBe(row.title);
    expect(info.游戏里程米).toBe(row.station * row.side);
    expect(info.宽高比).toBeCloseTo(row.width / row.height, 4);
    expect(sources[info.来源].页面).toMatch(/^https?:/);
    expect(info.图像).toMatch(/^https?:/);
    expect(info.原图摘要).toMatch(/^[a-f0-9]{64}$/);
    expect(info.原图四角千分位).toHaveLength(8);
    await check(muralImage(row.number, true), info.近景摘要);
  }
  expect(pages).toHaveLength(Math.ceil(wallBands.length / 16));
  for (const [i, page] of pages.entries()) {
    const path = stripImage(i);
    expect(path.endsWith("/" + page.文件)).toBeTrue();
    await check(path, page.摘要);
    for (const [j, number] of page.格序.entries()) {
      const b = wallBands[16 * i + j]!;
      expect(b.art.number).toBe(number);
      expect(b.strip).toBe(i);
      used.add(number);
      const [u, v, w, h] = b.offset;
      expect(Math.floor((u + w / 2) * 4) + 4 * Math.floor((1 - v - h / 2) * 4)).toBe(j);
      expect(w * 896).toBe(216);
      expect(h * 448).toBe(104);
    }
  }
  expect(used.size).toBe(wallBands.length);
});

test("distance pages have a separate budget and load at most four requests at once", async () => {
  const freed: number[] = [];
  const pending = Array.from({ length: 8 }, (_, strip) => ({ strip }));
  let loads = 0;
  const cache = muralCache(
    (im) => im.width,
    (id) => freed.push(id),
    () => {},
    async () => ({ width: ++loads }) as HTMLImageElement,
  );
  cache.schedule(pending);
  expect(loads).toBe(4);
  await Bun.sleep(0);
  cache.schedule(pending);
  await Bun.sleep(0);
  expect(cache.schedule(pending)).toBe("ready");
  expect(freed).toHaveLength(0);
  cache.schedule([{ number: 1, full: true }]);
  await Bun.sleep(0);
  expect(freed).toHaveLength(2);
  expect(cache.get({ strip: 7 })).toBe(8);
  expect(cache.get({ number: 1, full: true })).toBe(9);
});
