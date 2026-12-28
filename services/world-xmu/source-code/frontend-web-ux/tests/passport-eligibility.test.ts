import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { around, siteById, sites } from "../../backend-service/social-sites";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { chemistryLinkFooting } from "../src/pages/home/chemistry-link-status";
import { Game } from "../src/pages/home/game";
import { isPassportReference, passportCandidates } from "../src/pages/home/passport-approach";
import { campusBank, campusBankAt } from "../src/pages/home/public-places";
import { worldSections } from "../src/pages/home/scenery";
import { region, regions, StampBook } from "../src/pages/home/stamp-book";

function nearby(game: Game) {
  return around({ ...game.subject, y: game.height }).map(({ site }) => site);
}

let loaded: Game | undefined;
function district() {
  if (loaded) return loaded;
  const game = new Game();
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
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(new Scene(), game, true, new CanvasTexture(canvas))) {
      // Load the same floor and landing support used by the game.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  loaded = game;
  return game;
}

test("a bank approach or lobby never supplies the host residence stamp", () => {
  const game = district();
  for (const [key, residence, x, z] of [
    ["p389957", "b382456", -446.93, -80.01],
    ["p389958", "b389914", -352.12, -71.12],
    ["p389959", "b389897", -371.01, -96.88],
  ] as const) {
    const bank = campusBank(key)!;
    const host = siteById(residence)!;
    expect(siteById(key)).toBe(host);
    expect(bank.hostKey).toBe(residence);
    expect(isPassportReference(key)).toBe(true);
    expect(isPassportReference(residence)).toBe(false);

    expect(game.teleport({ x, z }, bank.inwardYaw, 0, 1)).toBe(true);
    expect(game.footSupport?.floor).toBe(1);
    expect(campusBankAt(game.player.x, game.player.z)).toEqual({ bank, zone: "interior" });
    expect(nearby(game)).toContain(host);
    expect(passportCandidates(game, nearby(game)).sites).toEqual([]);

    const [streetX, streetZ] = bank.street;
    expect(game.teleport({ x: streetX!, z: streetZ! }, bank.inwardYaw, 0)).toBe(true);
    expect(campusBankAt(game.player.x, game.player.z)).toEqual({ bank, zone: "approach" });
    expect(passportCandidates(game, nearby(game)).sites).toEqual([]);

    const target = walkTarget(directoryPlaces.find((place) => place.key === residence)!, true);
    expect(game.teleport(target)).toBe(true);
    expect(campusBankAt(game.player.x, game.player.z)).toBeUndefined();
    expect(passportCandidates(game, nearby(game), key).sites).toEqual([]);
    expect(passportCandidates(game, nearby(game), residence).sites).toContain(host);
  }
});

test("the chemistry link does not offer stamps from buildings beside it", () => {
  const game = district();
  const approach = { x: -1048.9, z: -397.24 };
  expect(game.teleport(approach, 0, 0, 0)).toBe(true);
  expect(chemistryLinkFooting(game.subject, game.footSupport)).toBeDefined();
  expect(passportCandidates(game, nearby(game)).sites).toEqual([]);

  const end = { x: -1041.75, z: -435.82 };
  expect(game.teleport(end, 0, 0, 2)).toBe(true);
  expect(game.footSupport?.floor).toBe(2);
  expect(chemistryLinkFooting(game.subject, game.footSupport)).toBeDefined();
  const chemistry = siteById("b382394")!;
  expect(nearby(game)).toContain(chemistry);
  expect(passportCandidates(game, nearby(game)).sites).toEqual([]);

  expect(game.teleport(end, 0, 0, 0)).toBe(true);
  expect(chemistryLinkFooting(game.subject, game.footSupport)).toBeUndefined();
  expect(passportCandidates(game, nearby(game)).sites).toContain(chemistry);

  for (const [x, z, key] of [
    [-1050.91, -387.8, "b387933"],
    [-1041.59, -456.97, "b382394"],
  ] as const) {
    expect(game.teleport({ x, z }, 0, 0, 0)).toBe(true);
    expect(chemistryLinkFooting(game.subject, game.footSupport)).toBeUndefined();
    expect(passportCandidates(game, nearby(game), key).sites).toContain(siteById(key)!);
  }
});

test("the seven-area badge and archived marks survive a passport round trip", () => {
  const storageKey = "siming.passport.v1";
  const archived = siteById("osm-560033586")!;
  const old = { site: archived.key, at: 1766400000000, together: true, online: false };
  let saved = JSON.stringify({ marks: [old], title: "同窗旅人", color: 2 });
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      getItem: (key: string) => (key === storageKey ? saved : null),
      setItem: (key: string, value: string) => {
        if (key === storageKey) saved = value;
      },
    },
    configurable: true,
  });
  try {
    const book = new StampBook();
    const badge = () => book.badges.find(({ title }) => title === "山海知己")!;
    expect(regions).toHaveLength(7);
    expect(regions).toContain("化学楼群");
    expect(badge().hint).toContain("7 个片区");
    expect(book.marks.get(archived.key)).toEqual(old);
    expect(book.collection.main).toHaveLength(540);
    expect(book.collection.references).toHaveLength(74);
    expect(book.collection.references).toContain(archived);

    const remaining = regions.filter((area) => area !== region(archived));
    for (const area of remaining.slice(0, -1)) {
      const site = sites.find((candidate) => region(candidate) === area)!;
      book.add({ site: site.key, at: old.at + 2000, together: false });
    }
    expect(badge().open).toBe(false);
    const last = sites.find((candidate) => region(candidate) === remaining.at(-1))!;
    book.add({ site: last.key, at: old.at + 2000, together: false });
    expect(badge().open).toBe(true);
    book.save();

    const reopened = new StampBook();
    expect(reopened.marks.get(archived.key)).toEqual(old);
    expect(reopened.title).toBe("同窗旅人");
    expect(reopened.color).toBe(2);
    expect(reopened.badges.find(({ title }) => title === "山海知己")?.open).toBe(true);

    const game = new Game();
    game.player = { x: archived.x, z: archived.z, yaw: 0 };
    const local = nearby(game);
    expect(local).toContain(archived);
    expect(passportCandidates(game, local).sites).not.toContain(archived);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
