// Inspect recorded road points and the actual game landings independently.
import { Scene } from "three";
import { BridgeDecks } from "../../frontend-web-ux/src/pages/home/bridge-decks";
import { Campus } from "../../frontend-web-ux/src/pages/home/campus";
import { Game } from "../../frontend-web-ux/src/pages/home/game";
import { elevatedRoad } from "../../frontend-web-ux/src/pages/home/scenery";
import { road, terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { map } from "../../frontend-web-ux/src/pages/home/geography";
import { isSaveData } from "../../backend-service/save";
import { audit } from "./spatial-street-views.mjs";
import { loadDistrict } from "../../frontend-web-ux/tests/west-village-world";

const id = 300926349;
const path = road(id);
const dist = ([x, z], [a, b]) => Math.hypot(x - a, z - b);
const asPoint = ([x, z]) => ({ x, z });
const current = (g) => [g.player.x, g.player.z];
export function scene(high) {
  const g = new Game();
  const decks = (g.bridges = new BridgeDecks());
  const [, width, layer, line] = map.roads.find((r) => r[0] === id);
  if (layer !== 1 || line.length !== 6) throw Error("Check west bridge topology");
  elevatedRoad(new Campus(new Scene(), g, high), id, width, line);
  return decks;
}

// Locate the one entry slab along each axis. Use the actual support edges,
// not fixed extension lengths or the first point of the search grid.
export function landing(decks, arm) {
  const { tip, junction, street, side } = arm;
  const u = tip.map((x, i) => (x - junction[i]) / dist(tip, junction));
  const along = (p, d) => p.map((x, i) => x + d * u[i]);
  const slabs = new Set();
  for (let i = -10; i <= 120; i++) {
    const s = decks.sample(...along(tip, i / 5), undefined, id)?.span;
    if (s?.entry) slabs.add(s);
  }
  if (slabs.size !== 1) throw Error("Expected one landing at " + side);
  const [s] = slabs;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
  const [inner, xz] = [mid(s.a, s.b), mid(s.c, s.d)].sort(
    (p, q) => dist(junction, p) - dist(junction, q),
  );
  const extensionM = dist(junction, xz) - dist(junction, tip);
  const hit = decks.sample(...xz, undefined, id);
  const ground = terrainHeight(...xz);
  if (
    dist(along(tip, extensionM), xz) > 1e-6 ||
    hit?.span !== s ||
    !Number.isFinite(hit.y) ||
    !Number.isFinite(ground)
  )
    throw Error("Misaligned landing at " + side);
  return {
    xz,
    extensionM,
    lengthM: dist(inner, xz),
    ground,
    top: hit.y,
    separationM: hit.y - ground,
    streetGapM: dist(street, xz),
    start: along(xz, 1.5),
  };
}

// The map references remain unchanged when a game landing moves.
// Keep the street end and bridge end of a staircase distinct.
export function approaches(decks) {
  const views = audit().rows;
  return [
    ["SW", 552775542, 0, 2, "街区136-04"],
    ["NW", 552775544, 1, 2, "街区136-05"],
    ["SE", 552775546, 5, 3, "街区136-03"],
    ["NE", 552775548, 4, 3, null],
  ].map(([side, way, i, j, view]) => {
    const tip = path[i],
      junction = path[j],
      steps = road(way);
    const street = steps.find((p) => dist(p, tip) > 0);
    if (steps.length !== 2 || !steps.some((p) => dist(p, tip) === 0) || !street)
      throw Error("Check stair " + way);
    if (view) {
      const [x, , z] = views.find((v) => v.id === view).xyz;
      if (dist(street, [x, z]) > 1e-6) throw Error("View no longer at street end " + view);
    }
    const start = tip.map((v, k) => v + (1.5 * (v - junction[k])) / dist(tip, junction));
    const deck = decks.sample(...tip, undefined, id);
    const ground = terrainHeight(...tip);
    if (!Number.isFinite(deck?.y) || !Number.isFinite(ground))
      throw Error("Missing span at " + side);
    return {
      side,
      way,
      view,
      street,
      tip,
      junction,
      start,
      streetGapM: dist(tip, street),
      ground,
      top: deck.y,
      separationM: deck.y - ground,
      entry: deck.span.entry,
    };
  });
}

export function crossing(roadLine) {
  const [[x, z], [u, v]] = path.slice(2, 4);
  const dx = u - x,
    dz = v - z;
  const hits = [];
  for (let i = 1; i < roadLine.length; i++) {
    const [a, b] = roadLine[i - 1],
      [c, d] = roadLine[i];
    const det = dx * (d - b) - dz * (c - a);
    if (!det) continue;
    const t = ((a - x) * (d - b) - (b - z) * (c - a)) / det;
    const s = ((a - x) * dz - (b - z) * dx) / det;
    if (t >= 0 && t <= 1 && s >= 0 && s <= 1) hits.push([x + t * dx, z + t * dz]);
  }
  if (hits.length !== 1) throw Error("Expected one transverse intersection");
  return hits[0];
}

export function layered(decks, way, game) {
  const xz = crossing(road(way));
  const deck = decks.sample(...xz, undefined, id);
  const ground = terrainHeight(...xz);
  if (!Number.isFinite(deck?.y) || !Number.isFinite(ground)) throw Error("Missing crossing");
  const restored = [];
  for (const upper of [false, true]) {
    const g = game ?? new Game();
    g.bridges = decks;
    const state = {
      ...new Game().snapshot(),
      player: { ...asPoint(xz), yaw: 0 },
      view: 0,
      ...(upper ? { onOverpass: true, bridgeId: id } : {}),
    };
    if (!isSaveData(state)) throw Error("Invalid in-memory state");
    g.restore(state);
    const ok =
      !!g.onBridge === upper &&
      g.snapshot().bridgeId === (upper ? id : undefined) &&
      dist(current(g), xz) < 1e-6 &&
      Math.abs(g.height - (upper ? deck.y : ground)) < 1e-6;
    restored.push({ upper, ok, y: g.height });
  }
  return { way, xz, ground, top: deck.y, separationM: deck.y - ground, restored };
}

function walk(g, a, b) {
  const [x, z] = a.start;
  if (
    !g.walkTo({ x, z }, Math.atan2(a.tip[0] - x, z - a.tip[1])) ||
    dist(current(g), a.start) > 1e-6 ||
    g.onBridge
  )
    throw Error("Invalid start " + a.side);
  const relocations = g.relocations;
  let frames = 0,
    maxDeltaM = 0,
    reason = null;
  const transitions = [];
  const middle = a.junction.map((v, k) => (v + b.junction[k]) / 2);
  const goals = [a.junction, middle, b.junction, b.start];
  for (const [i, goal] of goals.entries()) {
    let budget = 60 + Math.ceil(dist(current(g), goal) * 60);
    while (dist(current(g), goal) > 0.06 && budget-- > 0) {
      const before = g.height,
        was = !!g.onBridge;
      const [px, pz] = current(g);
      const angle = Math.atan2(goal[0] - px, pz - goal[1]) - g.view;
      const amount = Math.min(1, 3 * dist(current(g), goal));
      g.tick(1 / 60, amount * Math.sin(angle), amount * Math.cos(angle), false, false);
      frames++;
      if (
        g.relocations !== relocations ||
        g.flying ||
        g.boating ||
        g.biking ||
        g.underground ||
        !Number.isFinite(g.height)
      )
        throw Error("Invalid walk state");
      maxDeltaM = Math.max(maxDeltaM, Math.abs(g.height - before));
      if (was !== !!g.onBridge)
        transitions.push({ frame: frames, xz: current(g), on: !!g.onBridge });
      if (g.onBridge && g.snapshot().bridgeId !== id) throw Error("Wrong bridge");
    }
    if (dist(current(g), goal) > 0.06) {
      reason = "stopped";
      break;
    }
    if (i < 3 && !g.onBridge) {
      reason = "below-deck";
      break;
    }
  }
  if (
    !reason &&
    (g.onBridge || transitions.length !== 2 || !transitions[0].on || transitions[1].on)
  )
    reason = "wrong-transition";
  if (!reason && maxDeltaM >= 0.18) reason = "height-jump";
  return { from: a.side, to: b.side, frames, maxDeltaM, transitions, reason, finalXZ: current(g) };
}

export function inspect(high, district = false) {
  const game = district ? loadDistrict(high) : new Game();
  if (!district) game.bridges = scene(high);
  const decks = game.bridges;
  const arms = approaches(decks).map((arm) => {
    const { start: mapStart, ...ref } = arm;
    const entry = landing(decks, arm);
    return { ...ref, mapStart, landing: entry, start: entry.start };
  });
  const levels = [551716657, 436816941].map((w) => layered(decks, w, game));
  const walks = [];
  for (const a of arms.slice(0, 2))
    for (const b of arms.slice(2)) {
      walks.push(walk(game, a, b), walk(game, b, a));
    }
  return { high, district, arms, levels, walks };
}
if (import.meta.main) {
  const details = [inspect(false), inspect(true), inspect(false, true), inspect(true, true)];
  console.log(
    JSON.stringify(
      {
        frame: "SIM-1",
        unit: "game m",
        bridge: id,
        fieldVerified: false,
        liveTraffic: false,
        details,
      },
      null,
      2,
    ),
  );
  if (
    details.some(
      (d) => d.walks.some((w) => w.reason) || d.levels.some((l) => l.restored.some((r) => !r.ok)),
    )
  )
    process.exitCode = 1;
}
