import { afterEach, beforeAll, beforeEach, expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { simingSites } from "../../backend-service/social-server";
import { around, byKey, type Site } from "../../backend-service/social-sites";
import { CampusLife } from "../src/pages/home/campus-life";
import { locationOf } from "../src/pages/home/campus-link";
import { distance, Game, type Point } from "../src/pages/home/game";
import { passportSiteName } from "../src/pages/home/numbered-building-presentation";
import { passportArrivalSite, passportCandidates } from "../src/pages/home/passport-approach";
import { worldSections } from "../src/pages/home/scenery";
import { StampBook } from "../src/pages/home/stamp-book";

const pose = (x: number, z: number) => ({ x, z });
const siteKey = (label: string) => "seaside-" + label;
const westClaims = Array.from({ length: 12 }, (_, i) =>
  siteKey("W" + String(i + 7).padStart(2, "0")),
);
const approaches = {
  W08: { front: pose(697.4, 324.72), stair: pose(698.73, 322.33) },
  W09: {
    front: pose(674.61, 334.07),
    stair: pose(677.62, 334.82),
    side: pose(677.55, 332),
    rear: pose(694.2, 335),
    aroundRear: [pose(694.2, 342.5), pose(676.8, 342.5), pose(676.55, 335)],
  },
  W10: {
    front: pose(683.55, 359.73),
    stair: pose(684.72, 357.29),
    side: pose(681.9, 357.35),
    rear: pose(685, 342.5),
    aroundRear: [pose(676.6, 342.5), pose(676.6, 358)],
  },
  W11: { front: pose(699.33, 359.6), stair: pose(701.31, 357.04) },
  W12: { front: pose(693.33, 377.42), stair: pose(698.03, 376.13) },
  W15: { front: pose(683.69, 411.2), stair: pose(683.15, 408.8) },
  W16: { front: pose(702.58, 410.94), stair: pose(701.95, 408.67) },
};

const textNode = { textContent: "" };
const stampButton = {
  hidden: true,
  classList: { toggle: () => {} },
  querySelector: () => textNode,
};
let previousDocument: PropertyDescriptor | undefined;
function restoreDocument(previous: PropertyDescriptor | undefined) {
  if (previous) Object.defineProperty(globalThis, "document", previous);
  else Reflect.deleteProperty(globalThis, "document");
}

const model = new Game();
beforeAll(() => {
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
  try {
    for (const _ of worldSections(new Scene(), model, true, new CanvasTexture(canvas))) {
      // Load the actual stair supports, buildings and fences.
    }
  } finally {
    restoreDocument(previous);
  }
});

beforeEach(() => {
  const waterGear = { hidden: true };
  previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { getElementById: (id: string) => (id === "waterGear" ? waterGear : stampButton) },
    configurable: true,
  });
});
afterEach(() => restoreDocument(previousDocument));

function walker(start: Point) {
  const game = new Game();
  game.walks = model.walks;
  game.obstacles = model.obstacles;
  game.bridges = model.bridges;
  game.footbridge = model.footbridge;
  game.player = { ...start, yaw: 0 };
  expect(game.clearFootstep(start.x, start.z)).toBe(true);
  return game;
}

// Use the real passport picker, local award pathway and book. Stub the
// DOM and transport so each route begins with its own collected history.
function passport(game: Game, history: string[] = []) {
  const book = new StampBook();
  book.marks.clear();
  book.save = () => {};
  for (const label of history) book.add({ site: siteKey(label), at: 10, together: false });
  textNode.textContent = "";
  stampButton.hidden = true;
  const life = Object.assign(Object.create(CampusLife.prototype), {
    input: { g: game },
    book,
    link: { connected: false, move: () => {}, send: () => false },
    sound: { cue: () => {} },
    say: () => {},
    checkAt: 0,
    holdUntil: 0,
    lastLocation: "",
    lastPrompt: "",
    waiting: new Map(),
    nearby: [],
  }) as { check(now: number): void; stamp(site: Site): void; primary?: Site };
  let now = 1000;
  return {
    book,
    check(elapsed = 250) {
      life.check((now += elapsed));
      return { key: life.primary?.key, text: stampButton.hidden ? "" : textNode.textContent };
    },
    claim(label: string) {
      const site = byKey.get(siteKey(label));
      if (!site) throw Error("Missing west site " + label);
      life.stamp(site);
    },
  };
}

function walk(game: Game, target: Point, sprint: boolean, observe: () => void) {
  for (let frame = 0; frame < 210 && distance(game.player, target) > 0.13; frame++) {
    game.view = Math.atan2(target.x - game.player.x, game.player.z - target.z);
    game.tick(1 / 60, 0, 1, sprint, false);
    observe();
  }
  expect(game.walkingOnGround).toBe(true);
  return distance(game.player, target);
}

function activeClaims(game: Game, stale?: string) {
  const nearby = around({ ...game.subject, y: game.height }).map(({ site }) => site);
  const staleSite = stale && byKey.get(siteKey(stale));
  if (staleSite && !nearby.includes(staleSite)) nearby.push(staleSite);
  return passportCandidates(game, nearby);
}

function expectOnlyWestClaim(game: Game, label: string) {
  const { sites, preferred } = activeClaims(game);
  const key = siteKey(label);
  expect(preferred?.key).toBe(key);
  expect(sites.map((site) => site.key).filter((key) => westClaims.includes(key))).toEqual([key]);
  expect(passportArrivalSite(key, sites)?.key).toBe(key);
  expect(westClaims.filter((key) => simingSites.near(key, locationOf(game)))).toEqual([key]);
}

function expectOffer(offer: { key?: string; text: string }, label: string, history: string[]) {
  const key = siteKey(label);
  const prefix = history.includes(label) ? "已打卡 · " : "打卡 · ";
  expect(offer.key).toBe(key);
  expect(offer.text).toBe(prefix + passportSiteName(byKey.get(key)!));
}

test("W09 and W10 show the door reached by foot in all four stamp histories", () => {
  for (const history of [[], ["W09"], ["W10"], ["W09", "W10"]]) {
    for (const label of ["W09", "W10"] as const) {
      const other = label === "W09" ? "W10" : "W09";
      const { front, stair, side, rear, aroundRear } = approaches[label];
      for (const start of [front, side]) {
        const game = walker(start);
        const view = passport(game, history);
        view.check();
        expect(
          walk(game, stair, start === side, () => {
            expect(view.check(1000 / 60).key).not.toBe(siteKey(other));
          }),
        ).toBeLessThanOrEqual(0.13);
        expectOnlyWestClaim(game, label);
        expectOffer(view.check(), label, history);

        expect(walk(game, side, false, () => view.check(1000 / 60))).toBeLessThanOrEqual(0.13);
        expect(view.check().key).not.toBe(siteKey(label));
        expect(simingSites.near(siteKey(label), locationOf(game))).toBe(false);
        const stale = activeClaims(game, label);
        expect(passportArrivalSite(siteKey(label), stale.sites)).toBeUndefined();
        view.claim(label);
        expect([...view.book.marks.keys()]).toEqual(history.map(siteKey));
      }

      const game = walker(rear);
      const view = passport(game, history);
      const checkRear = () => {
        expect(view.check(1000 / 60).key).not.toBe(siteKey(label));
        expect(simingSites.near(siteKey(label), locationOf(game))).toBe(false);
      };
      checkRear();
      expect(walk(game, stair, true, checkRear)).toBeGreaterThan(10);
      view.claim(label);
      expect([...view.book.marks.keys()]).toEqual(history.map(siteKey));
      for (const point of [...aroundRear, stair]) {
        expect(walk(game, point, true, () => view.check(1000 / 60))).toBeLessThanOrEqual(0.13);
      }
      expectOnlyWestClaim(game, label);
      expectOffer(view.check(), label, history);
    }
  }
});

test("the east and north fences reject the W08 offer and the stale reward", () => {
  for (const [start, across] of [
    [pose(711.75, 303.09), pose(706, 303.09)],
    [pose(698.78, 300.44), pose(698.78, 305)],
  ] as const) {
    const game = walker(start);
    const view = passport(game);
    const checkFence = () => {
      expect(view.check(1000 / 60).key).not.toBe(siteKey("W08"));
      expect(simingSites.near(siteKey("W08"), locationOf(game))).toBe(false);
    };
    checkFence();
    expect(walk(game, across, true, checkFence)).toBeGreaterThan(4);
    expect(distance(start, game.player)).toBeLessThan(0.5);
    view.claim("W08");
    expect(view.book.marks.size).toBe(0);
  }
});

test("intervening ground never offers the nearby but unrelated building", () => {
  for (const [point, mistaken] of [
    [approaches.W10.front, "W13"],
    [approaches.W11.front, "W12"],
    [approaches.W12.front, "W14"],
    [approaches.W15.stair, "W17"],
  ] as const) {
    const game = walker(point);
    const view = passport(game);
    const key = siteKey(mistaken);
    expect(view.check().key).not.toBe(key);
    expect(activeClaims(game, mistaken).sites.map((site) => site.key)).not.toContain(key);
    expect(simingSites.near(key, locationOf(game))).toBe(false);
    view.claim(mistaken);
    expect(view.book.marks.size).toBe(0);
  }
});

test("walking up to seven separate doors can award only the reached building", () => {
  for (const [label, { front, stair }] of Object.entries(approaches)) {
    const game = walker(front);
    const view = passport(game);
    expect(walk(game, stair, false, () => view.check(1000 / 60))).toBeLessThanOrEqual(0.13);
    expectOnlyWestClaim(game, label);
    expect(view.check().key).toBe(siteKey(label));
    for (const other of ["W08", "W09", "W10", "W11", "W12", "W15", "W16"])
      if (other !== label) view.claim(other);
    expect(view.book.marks.size).toBe(0);
    view.claim(label);
    expect([...view.book.marks.keys()]).toEqual([siteKey(label)]);
    expect(view.check().text).toMatch(/^已打卡 · /);
    game.biking = true;
    expect(view.check().key).not.toBe(siteKey(label));
    expect(simingSites.near(siteKey(label), locationOf(game))).toBe(false);
  }
});
