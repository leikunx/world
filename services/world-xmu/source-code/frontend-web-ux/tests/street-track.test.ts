import { expect, test } from "bun:test";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { distance, type Game } from "../src/pages/home/game";
import { haiyunStudentStop } from "../src/pages/home/haiyun-student-stop";
import { sportsLocal } from "../src/pages/home/sports-coordinates";
import { streetLanes } from "../src/pages/home/street-traffic";
import { carBody, Fleet, overlaps, playerBody } from "../src/pages/home/transit-fleet";
import { transitNetwork } from "../src/pages/home/transit-path";
import { furniture, waitingPoint } from "../src/pages/home/transit-platform";
import { WalkingGuide } from "../src/pages/home/walking-route";
import { campusGame } from "./campus-fixture";

const { routes, stops } = transitNetwork();
const track = walkTarget(directoryPlaces.find((p) => p.key === "haiyun-track")!);
const dt = 1 / 60;

// A walk from the track used to replan indefinitely on the steep bank,
// even without a single coach nearby. Keep both public stops distinct
// from the directory entry for the apartment gate.
function traffic(g: Game) {
  const parked = carBody(g.car.x, g.car.z, g.car.yaw);
  const foot = () => playerBody(g.player, g.trafficHeight, false);
  const actors = () => [parked, foot()];
  const fleet = new Fleet(routes, actors(), streetLanes());
  g.busAt = (x, z, r, h) => fleet.blocksPoint(x, z, r, h);
  return () => {
    fleet.advance(dt, actors);
    const p = foot();
    if (fleet.nearbyVehicles(p.x, p.z, 7).some((v) => !v.away && overlaps(p, v.pose)))
      throw Error("Vehicle contact on the walk to the track");
  };
}

for (const id of ["flats", "student", "gate"] as const) {
  const stop = id === "gate" ? undefined : stops.get(id)!;
  const place = stop
    ? { ...waitingPoint(stop).point, key: id + "-wait", entrance: stop }
    : haiyunStudentStop;
  for (const returning of [true, false]) {
    test("Haiyun track via the apartment crossing " + (returning ? "to " : "from ") + id, () => {
      const g = campusGame(false);
      for (const s of stops.values()) g.obstacles.push(...furniture(s));
      const start = returning ? track : place;
      const end = returning ? place : track;
      expect(g.walkTo(start, 0)).toBe(true);
      expect(distance(start, g.player)).toBeLessThan(0.01);
      const initial = g.relocations;
      const advance = stop ? traffic(g) : undefined;
      const guide = new WalkingGuide(g, end, true);
      try {
        for (let n = 0; guide.state === "planning" && n < 2000; n++) guide.update();
        expect(guide.state).toBe("ready");
        guide.toggleFollow();
        const marks = new Set<string>();
        let prior = g.height;
        let largest = 0;
        for (let i = 0; i < 10800 && guide.following && distance(g.player, end) > 0.2; i++) {
          const input = guide.steer(0, 1, dt, false);
          g.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
          advance?.();
          guide.update();
          const [u, v] = sportsLocal(g.player.x, g.player.z);
          if (u > 10 && u < 16 && Math.abs(v - 290.4) < 2.5) marks.add("track");
          if (u > 4 && u < 6.2 && g.footSupport?.deck.count) marks.add("steps");
          if (Math.hypot(u + 2.69, v - 290.4) < 1) marks.add("crossing");
          if (Math.hypot(u + 46.04, v - 287.76) < 1) marks.add("bend");
          largest = Math.max(largest, Math.abs(g.height - prior));
          prior = g.height;
          if (i === 600 && returning) expect(distance(start, g.player)).toBeGreaterThan(20);
        }
        const order = ["bend", "crossing", "steps", "track"];
        expect([...marks]).toEqual(returning ? order.reverse() : order);
        expect(distance(g.player, end)).toBeLessThan(0.26);
        expect(g.relocations).toBe(initial);
        expect(largest).toBeLessThanOrEqual(0.245);
      } finally {
        guide.dispose();
      }
    });
  }
}
