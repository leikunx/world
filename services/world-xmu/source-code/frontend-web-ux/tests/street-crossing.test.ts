import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { teachingGate as gate } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { along, haiyun } from "../src/pages/home/public-places";
import { terrainHeight } from "../src/pages/home/relief";
import { streetLanes, streetPose } from "../src/pages/home/street-traffic";
import { haiyunRooms } from "../src/pages/home/teaching-halls";
import { coachGap } from "../src/pages/home/transit-camera";
import { type Bus, coachPose, Fleet, overlaps, playerBody } from "../src/pages/home/transit-fleet";
import { sample, transitNetwork } from "../src/pages/home/transit-path";

const sin = Math.sin(gate.yaw),
  cos = Math.cos(gate.yaw);
const point = (depth: number, offset = 0) => ({
  x: gate.x + depth * sin + offset * cos,
  z: gate.z + depth * cos - offset * sin,
});
const centre = point(16.24);
const stripes = {
  ...centre,
  y: terrainHeight(centre.x, centre.z),
  dx: cos,
  dz: -sin,
  half: 2.735,
  width: 4.765,
};
const { routes } = transitNetwork();
const shuttle = routes.find((r) => r.line.number === "海韵高峰专线")!;

function approach(bus: Bus, s: number, speed = sample(bus.track, s).speed) {
  const { track } = bus;
  Object.assign(bus, {
    s,
    previous: s,
    speed,
    next: track.calls.filter((c) => c.s < s).length,
    pose: coachPose(track, s, bus.scale),
  });
}

function busAt(track: typeof shuttle, s: number, speed: number) {
  const fleet = new Fleet([track], [], [], () => 1);
  approach(fleet.buses[0]!, s, speed);
  return fleet;
}

// In the mixed fleet the 4810 s approach reached a permanent face-off
// seven seconds later. Start before the bend, keeping the whole coach
// and the original separation test. Reverse the order of the two buses.
for (const [name, first, second, aEnd, bEnd] of [
  ["gate", 778.75, 6302.75, 868, 6372],
  ["teaching bend", 973.8, 6150.5, 1020, 6212],
  ["long bend", 1413.25, 5685, 1497, 5767],
] as const) {
  test("opposing shuttles both clear the " + name + " without contact", () => {
    for (const reverse of [false, true]) {
      const fleet = new Fleet([shuttle], [], [], () => 2);
      const [a, b] = reverse
        ? [fleet.buses[1]!, fleet.buses[0]!]
        : [fleet.buses[0]!, fleet.buses[1]!];
      approach(a, first);
      approach(b, second);
      for (let i = 0; i < 600 && (a.s < aEnd || b.s < bEnd); i++) {
        const sa = a.s,
          sb = b.s;
        fleet.advance(0.1);
        if (overlaps(a.pose, b.pose)) throw Error("shuttles touched on " + name);
        for (const delta of [a.s - sa, b.s - sb]) {
          if (delta < 0 || delta > 0.64) throw Error("non-continuous passage on " + name);
        }
      }
      expect(a.s).toBeGreaterThanOrEqual(aEnd);
      expect(b.s).toBeGreaterThanOrEqual(bEnd);
    }
  });
}

test("three shuttles leave the stripes free for a walker and resume in both directions", () => {
  const fleet = new Fleet([shuttle]);
  const [lead, back, last] = fleet.buses;
  approach(lead!, 798.75);
  approach(back!, 6301.75);
  approach(last!, 782);
  const walker = playerBody({ ...centre, yaw: gate.yaw }, stripes.y, false);
  const stop = routes.find(
    (r) => r.line.number === "22" && r.calls.some((c) => c.id === "zengBack"),
  )!;
  const berth = coachPose(stop, stop.calls.find((c) => c.id === "zengBack")!.s, 1);
  let queued = false;
  for (let i = 0; i < 600; i++) {
    const occupied = i < 140;
    fleet.advance(0.1, occupied ? [walker] : []);
    for (const a of fleet.buses) {
      if (occupied && overlaps(a.pose, stripes, 0.34)) throw Error("shuttle on occupied crossing");
      if (fleet.buses.some((b) => b !== a && overlaps(a.pose, b.pose, 0.02)))
        throw Error("shuttles touched in the gate queue");
    }
    if (occupied && lead!.speed < 0.1 && lead!.s > 818) {
      queued = true;
      expect(overlaps(lead!.pose, berth, 0.075)).toBe(false);
    }
  }
  expect(queued).toBe(true);
  expect(last!.s).toBeGreaterThan(869);
  expect(lead!.s).toBeGreaterThan(last!.s);
  expect(back!.s).toBeGreaterThan(6375);
});

// The two turns meet the gate-side edge of the stripes. Only one of
// their paths intersects the centre line perpendicular to the main road.
for (const [side, arc, waiting] of [
  ["in", 817, 9.4],
  ["out", 6330, 19],
] as const) {
  test("the campus shuttle queues clear of the gate crossing on the way " + side, () => {
    const fleet = busAt(shuttle, arc, 5);
    const bus = fleet.buses[0]!;
    const p = point(waiting);
    const foot = playerBody({ ...p, yaw: gate.yaw }, terrainHeight(p.x, p.z), false);
    let blocked = false;
    for (let i = 0; i < 120; i++) {
      fleet.advance(0.1, [foot]);
      blocked ||= overlaps(bus.pose, stripes, 0.34);
      expect(overlaps(bus.pose, foot)).toBe(false);
    }
    expect(blocked).toBe(false);
    expect(bus.speed).toBeLessThan(0.1);
    expect(bus.s).toBeGreaterThan(arc + 4);
    let through = false;
    for (let i = 0; i < 160; i++) {
      fleet.advance(0.1);
      through ||= overlaps(bus.pose, stripes);
    }
    expect(through).toBe(true);
    expect(overlaps(bus.pose, stripes)).toBe(false);
    expect(bus.s).toBeGreaterThan(arc + 45);
  });
}

const distance = (p: { x: number; z: number }) => Math.hypot(p.x - centre.x, p.z - centre.z);
function closest(track: Parameters<typeof sample>[0]) {
  let at = 0,
    best = Infinity;
  for (let i = 0; i < track.length; i += 1) {
    const d = distance(sample(track, i));
    if (d < best) {
      best = d;
      at = i;
    }
  }
  return { at, best };
}
const privateRoutes = [...new Map(streetLanes().map((lane) => [lane.track, lane])).values()].filter(
  ({ track }) => closest(track).best < stripes.width,
);

test("both non-ticket lanes wait for a pedestrian and clear the stripes afterwards", () => {
  expect(privateRoutes).toHaveLength(2);
  const p = playerBody({ ...centre, yaw: gate.yaw }, stripes.y, false);
  for (const lane of privateRoutes) {
    const { at } = closest(lane.track);
    const fleet = new Fleet([], [], [{ ...lane, offset: (at - 26) / lane.track.length }]);
    const car = fleet.cars[0]!;
    for (let i = 0; i < 90; i++) {
      fleet.advance(0.1, [p]);
      expect(overlaps(car.pose, stripes, 0.34)).toBe(false);
    }
    expect(car.speed).toBeLessThan(0.1);
    expect(car.s).toBeGreaterThan(at - 15);
    for (let i = 0; i < 100; i++) fleet.advance(0.1);
    expect(car.s).toBeGreaterThan(at + 15);
  }
});

function walkAcross(fleet: Fleet, from: number) {
  const game = new Game();
  const end = point(from > 15 ? 9.6 : 23);
  game.player = { ...point(from), yaw: gate.yaw + (from > 15 ? Math.PI : 0) };
  game.busAt = (x, z, r, h) => fleet.blocksPoint(x, z, r, h);
  let touched = false;
  for (let frame = 0; frame < 720; frame++) {
    game.view = Math.atan2(end.x - game.player.x, game.player.z - end.z);
    game.tick(1 / 60, 0, 1, false, false);
    const p = playerBody(game.player, game.trafficHeight, false);
    fleet.advance(1 / 60, [p]);
    touched ||= fleet.vehicles.some((v) => !v.away && overlaps(v.pose, p));
    if (Math.hypot(game.player.x - end.x, game.player.z - end.z) < 0.14) break;
  }
  expect(touched).toBe(false);
  expect(Math.hypot(game.player.x - end.x, game.player.z - end.z)).toBeLessThan(0.14);
}

test("a queued outbound shuttle leaves space to step off the last stripe towards the gate", () => {
  const fleet = busAt(shuttle, 6330, 5);
  const person = playerBody({ ...point(19), yaw: gate.yaw }, stripes.y, false);
  for (let i = 0; i < 120; i++) fleet.advance(0.1, [person]);
  expect(fleet.buses[0]!.speed).toBeLessThan(0.1);
  expect(fleet.blocksPoint(point(9.4).x, point(9.4).z, 0.34, 0)).toBe(false);
  walkAcross(fleet, 23);
});

test("the far corner of the stripes is detected in either axis order", () => {
  const body = coachPose(shuttle, 6354.08, 0.69);
  const equivalent = { ...stripes, dx: sin, dz: cos, half: stripes.width, width: stripes.half };
  expect(overlaps(equivalent, body)).toBe(true);
  expect(overlaps(stripes, body)).toBe(true);
  expect(overlaps(body, stripes)).toBe(true);
});

test("a shuttle just before the turn yields until the walker leaves the landing", () => {
  const fleet = busAt(shuttle, 834, 3);
  walkAcross(fleet, 23);
  expect(fleet.buses[0]!.s).toBeLessThan(835);
  expect(overlaps(fleet.buses[0]!.pose, stripes, 0.34)).toBe(false);
  for (let i = 0; i < 80; i++) fleet.advance(0.1);
  expect(fleet.buses[0]!.s).toBeGreaterThan(850);
});

test("late walkers wait out the tail swing of a turning shuttle then continue across", () => {
  for (const arc of [835, 836, 838, 840, 842, 6351, 6353, 6355, 6357, 6359, 6361]) {
    const fleet = busAt(shuttle, arc, 3);
    walkAcross(fleet, 23);
    expect(fleet.buses[0]!.s).toBeGreaterThan(arc + 7);
  }
});

test("a slow 22 leaving its stop and a person arriving from the gate both clear the crossing", () => {
  const track = routes.find(
    (r) => r.line.number === "22" && r.calls.some((c) => c.id === "zengBack"),
  )!;
  const stop = track.calls.find((c) => c.id === "zengBack")!;
  for (const t of [1.4, 1.3, 1.5, 1, 2]) {
    const fleet = busAt(track, stop.s + 0.5 * 1.33 * t * t, 1.33 * t);
    walkAcross(fleet, 9.45);
    expect(fleet.buses[0]!.s).toBeGreaterThan(stop.s + 15);
  }
});

test("a southbound queue leaves the shuttle room to finish its turn in front of the gate", () => {
  for (const line of ["D520", "20", "22", "D100"]) {
    const track = routes.find(
      (r) => r.line.number === line && r.calls.some((c) => c.id === "zengBack"),
    )!;
    const stop = track.calls.find((c) => c.id === "zengBack")!;
    const fleet = new Fleet([track, shuttle], [], [], () => 1);
    const [coach, turning] = fleet.buses;
    const reset = (v: (typeof fleet.buses)[number], s: number) => {
      v.s = v.previous = s;
      v.speed = v.wait = v.away = 0;
      v.next = v.track.calls.filter((c) => c.s <= s).length;
      v.pose = coachPose(v.track, s, v.scale);
    };
    reset(coach!, stop.s);
    reset(turning!, 6360.074);
    const walker = playerBody({ ...point(16.78, 0.07), yaw: gate.yaw + Math.PI }, stripes.y, false);
    for (let i = 0; i < 90; i++) {
      fleet.advance(0.1, [walker]);
      expect(overlaps(coach!.pose, turning!.pose)).toBe(false);
      expect(overlaps(walker, turning!.pose)).toBe(false);
    }
    expect(turning!.s, line).toBeGreaterThan(6370);
    expect(overlaps(coach!.pose, stripes, 0.34)).toBe(false);
    for (let i = 0; i < 120; i++) fleet.advance(0.1);
    expect(coach!.s, line).toBeGreaterThan(stop.s + 25);
  }
});

test("a walker reaching the side of a passing coach can finish the crossing without backing up", () => {
  for (const id of ["zeng", "zengBack"]) {
    const track = routes.find((r) => r.line.number === "20" && r.calls.some((c) => c.id === id))!;
    const stop = track.calls.find((c) => c.id === id)!;
    let at = stop.s;
    for (let s = stop.s - 25; s <= stop.s + 25; s++)
      if (distance(sample(track, s)) < distance(sample(track, at))) at = s;
    expect(distance(sample(track, at))).toBeLessThan(stripes.width);
    for (const start of [23, 9.4])
      for (const delta of [-8.4, -8, -7, -6, -3, 0]) {
        for (const speed of [1, 3, 6]) walkAcross(busAt(track, at + delta, speed), start);
      }
  }
});

test("private through traffic remains solid and releases walkers approaching from either side", () => {
  for (const lane of privateRoutes) {
    const { at } = closest(lane.track);
    for (const start of [23, 9.4])
      for (const delta of [-8.4, -8, -7, -6, -3, 0]) {
        const fleet = new Fleet([], [], [lane]);
        const car = fleet.cars[0]!;
        const s = at + delta;
        Object.assign(car, {
          s,
          previous: s,
          speed: delta <= -7 ? 1 : 3,
          pose: streetPose(lane.track, s, lane.motor),
        });
        walkAcross(fleet, start);
      }
  }
});

// The lesson marker is on the outside edge of the return lane. A bus
// approaching the other way passes the stair before reaching its stop.
function schoolWalk(
  at: number,
  depth: number,
  wait: number,
  eye: boolean,
  speed = 6.3,
  offset = 0,
) {
  const fleet = busAt(shuttle, at, speed);
  const bus = fleet.buses[0]!;
  const game = new Game();
  const campus = new Campus(new Scene(), game, true);
  campus.sign = () => {};
  haiyunRooms(campus, terrainHeight(908, 429));
  const [x, z] = along(haiyun, offset, depth);
  game.player = { x, z, yaw: -haiyun.yaw };
  game.view = -haiyun.yaw;
  if (eye) game.changeView();
  game.busAt = (x, z, r, h) => fleet.blocksPoint(x, z, r, h);
  const foot = () => playerBody(game.player, game.trafficHeight, false);
  let contact = false;
  let landing: number | undefined;
  for (let t = 0; t < wait * 10; t++) fleet.advance(0.1, [foot()]);
  const advance = (input: number) => {
    game.tick(1 / 60, 0, input, false, false);
    const p = foot();
    fleet.advance(1 / 60, [p]);
    if (game.footSupport?.floor === 1) landing ??= game.height;
    contact ||= overlaps(bus.pose, p) || coachGap(bus, p.x, p.y, p.z, 0.34, false) < 0;
  };
  for (let i = 0; i < 378; i++) advance(i % 126 < 108 ? 1 : 0);
  expect(game.footSupport?.floor, String(at)).toBe(1);
  expect(landing).toBeCloseTo(haiyun.floor);
  expect(bus.s).toBeGreaterThan(at + 9);
  for (let i = 0; i < 413 && game.player.z - z < 0; i++) advance(-1);
  expect(game.player.z).toBeGreaterThanOrEqual(z);
  expect(game.footSupport?.floor ?? 0).toBe(0);
  expect(game.roomView).toBe(eye);
  expect(game.relocations).toBe(0);
  expect(game.walkingOnGround).toBe(true);
  expect(contact).toBe(false);
}

test("a walker and an arriving shuttle both clear the central teaching stairs", () => {
  for (const arc of [900.8557, 904.0057, 907.1557, 910.31, 912.6, 915.33])
    schoolWalk(arc, haiyun.approach, 0, true);
});

test("a shuttle on the return lane yields to a player already at the lesson marker", () => {
  schoolWalk(6275.256488, haiyun.approach, 8, false, 5.38739);
});

test("a late walker can cross behind a departing shuttle and then leave by the same stairs", () => {
  for (const arc of [6281.7, 6284.4, 6287.4, 6290.8]) schoolWalk(arc, 9.6, 0, false);
});

test("waiting for a shuttle while holding forward cannot carry a walker into the stair rail", () => {
  for (const offset of [1, -1]) {
    schoolWalk(6281.013, 9.6, 0, false, 6.3, offset);
    schoolWalk(902.7457, haiyun.approach, 0, true, 6.3, offset);
  }
});
