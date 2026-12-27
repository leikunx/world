import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { byKey, metres, sites, stampRange } from "../../backend-service/social-sites";
import {
  directoryPlaces,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import { Game, groundLevel } from "../src/pages/home/game";
import { inside, map } from "../src/pages/home/geography";
import {
  isLocationOnlyNumberedBuilding,
  numberedBuildingReference,
  passportCollection,
} from "../src/pages/home/numbered-building-presentation";
import { worldSections } from "../src/pages/home/scenery";
import { walkingRoute } from "../src/pages/home/walking-route";

const records = [
  ["osm-156166981", "逸夫楼东南侧 · 草地窗墙外", -614.6, -331.9],
  ["osm-156166983", "湖岸步道旁 · 红砖短楼外", -594.7, -314.6],
  ["osm-156166984", "芙蓉3西南侧 · 草地窗墙外", -589.1, -354.3],
  ["osm-560033624", "凌云3东北侧 · 高挡墙外", -221.7, -358.4],
  ["osm-560033626", "凌云2东北坡 · 红砖楼外", -302.9, -385.5],
  ["osm-560033627", "凌云3西北坡 · 浅墙折角外", -268, -385.9],
  ["osm-560033629", "勤业餐厅东侧 · 坡地楼外", -424.7, -425.8],
  ["osm-560035889", "凌云4东侧 · 弯道路口", -300.1, -568],
] as const;

const routes = [
  ["b382423", "osm-156166981", "osm-156166983", "osm-156166984", "b382487"],
  ["b393366", "osm-560033624", "osm-560033627", "osm-560033626", "b393364"],
  ["b382489", "osm-560033629", "b393337"],
  ["b393383", "osm-560035889", "b393385"],
] as const;

function model(high: boolean) {
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const game = new Game();
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Drain the normal procedural scene, including slope and tree collisions.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

test("eight numbered clues keep the original passport records and search by both names", () => {
  const legacy = new Set(records.map(([key]) => key));
  const progress = passportCollection(sites, legacy);
  expect(progress.references).toHaveLength(74);
  expect(progress.referenceCollected).toBe(legacy.size);
  expect(progress.mainCollected).toBe(0);

  for (const [key, displayName, walkX, walkZ] of records) {
    const site = byKey.get(key)!;
    const reference = numberedBuildingReference(site)!;
    expect(site).toMatchObject({ key, walkX, walkZ });
    expect(progress.references).toContain(site);
    expect(isLocationOnlyNumberedBuilding(site)).toBe(true);
    expect(reference.displayName).toBe(displayName);
    expect(reference.hint).toContain("待核");
    for (const query of [
      site.name,
      key.slice(-5),
      key.slice(4),
      displayName,
      ...reference.aliases,
    ]) {
      const place = searchPlaces(query, "").find((result) => result.key === key)!;
      expect(place).toMatchObject({
        key,
        name: site.name,
        displayName,
        noStamp: true,
        access: { label: "楼外记录 · 楼名待核", hint: reference.hint },
      });
    }
  }
});

test("the outdoor clues have safe landings and continuous walks to the named landmarks", () => {
  const place = (key: string) => directoryPlaces.find((entry) => entry.key === key)!;
  for (const high of [false, true]) {
    const game = model(high);
    for (const [key] of records) {
      const site = byKey.get(key)!;
      const entry = place(key);
      const { walk, look, pitch } = numberedBuildingReference(site)!.approach!;
      const [x, z] = walk;
      const [lookX, lookZ] = look;
      const yaw = Math.atan2(lookX - x, z - lookZ);
      expect(walkStart(entry), key).toEqual({ x, z, yaw });
      const target = walkTarget(entry);
      expect(target, key).toMatchObject({
        x,
        z,
        pitch,
        lookAt: { x: lookX, z: lookZ },
        outlineCenter: { x: site.x, z: site.z },
      });
      expect(target.entrance, key).toBeUndefined();

      const outline = map.buildings.find(([way]) => key === `osm-${way}`)![2];
      expect(inside(outline, x, z), key).toBe(false);
      const y = groundLevel(x, z);
      expect(metres(site, { x, z, y }), key).toBeLessThan(stampRange);
      expect(game.solid(x, z, 0.75), key).toBe(false);
      expect(game.walkTo({ x, z }, yaw, pitch), key).toBe(true);
      expect(game.player, key).toMatchObject({ x, z });
      expect(game.walkingOnGround, key).toBe(true);
    }

    for (const route of routes) {
      for (let i = 1; i < route.length; i++) {
        const from = route[i - 1]!;
        const to = route[i]!;
        const leg = `${from} → ${to}`;
        const source = walkStart(place(from));
        const destination = walkTarget(place(to));
        expect(game.walkTo(source, source.yaw), leg).toBe(true);
        expect(game.player, leg).toMatchObject({ x: source.x, z: source.z });
        const plan = walkingRoute(game, destination);
        let step = plan.next();
        while (!step.done) step = plan.next();
        expect(step.value?.at(-1), leg).toMatchObject({
          x: destination.x,
          z: destination.z,
        });
      }
    }
  }
});

test("an exact building name excludes neighboring clues until the direction is specified", () => {
  for (const [name, clue, key] of [
    ["逸夫楼", "逸夫楼东南", "osm-156166981"],
    ["勤业餐厅", "勤业餐厅东侧", "osm-560033629"],
    ["芙蓉3", "芙蓉三西南", "osm-156166984"],
  ] as const) {
    const exact = searchPlaces(name, "");
    expect(exact.length).toBeGreaterThan(0);
    expect(exact.some((p) => p.key === key)).toBe(false);
    expect(searchPlaces(clue, "").some((p) => p.key === key)).toBe(true);
  }
});
