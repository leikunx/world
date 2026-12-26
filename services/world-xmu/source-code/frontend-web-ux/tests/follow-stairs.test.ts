import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { walks } from "../src/pages/home/walk-surfaces";

const simulationHz = 120;
const rise = 2.52;
type Frame = { y: number; pitch: number; yaw: number; back: number; z: number };

function route(fps: number, firstPerson: boolean, mech: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game);
  // A dry, clear site. Register the fixture above the outdoor terrain, with
  // enough room for the real chase boom in both directions.
  campus.place(460, 350);
  const surfaces = walks(campus);
  surfaces.landing(campus, 0, 3, 12, 6, 40, 1);
  surfaces.flight(campus, 0, 0, 8, 0.33, 14, 40 + rise, 0.18, 1);
  surfaces.landing(campus, 0, -7.62, 12, 6, 40 + rise, 1, true);
  const start = campus.project(0, 1.2);
  expect(game.teleport(start, 0, undefined, 1)).toBe(true);
  game.firstPerson = firstPerson;
  game.character = mech ? "changfeng" : "lanyu";

  const camera = new PerspectiveCamera(61, 16 / 9, 0.19, 2400);
  const chase = chaseState({ matches: false });
  const ray = new Vector3();
  const dt = 1 / fps;
  function capture(): Frame {
    follow(game, camera, chase, dt);
    camera.getWorldDirection(ray);
    return {
      y: camera.position.y,
      pitch: Math.atan2(ray.y, Math.hypot(ray.x, ray.z)),
      yaw: Math.atan2(ray.x, -ray.z),
      back: Math.hypot(camera.position.x - game.player.x, camera.position.z - game.player.z),
      z: game.player.z - campus.oz,
    };
  }
  const frames = [capture()];

  // Advance identical real movement at every render rate. Only follow()'s
  // sampling interval changes, so movement integration does not mask camera drift.
  function phase(seconds: number, control: (fraction: number) => number = () => 0) {
    const series: Frame[] = [];
    const ticks = Math.round(seconds * simulationHz);
    for (let i = 1; i <= ticks; i++) {
      game.tick(1 / simulationHz, 0, control(i / ticks), false, false);
      if (i % (simulationHz / fps) === 0) series.push(capture());
    }
    frames.push(...series);
    return series;
  }

  function walk(z: number, seconds: number) {
    const target = campus.project(0, z);
    const uphill = target.z < game.player.z;
    game.view = uphill ? 0 : Math.PI;
    const motion = phase(seconds, () => {
      const remaining = (target.z - game.player.z) * (uphill ? -1 : 1);
      return remaining > 0.003 ? Math.min(0.65, remaining * 2.5) : 0;
    });
    expect(Math.abs(game.player.z - target.z)).toBeLessThan(0.005);
    return motion;
  }

  function turn(to: number) {
    const from = game.view;
    return phase(1, (t) => {
      game.view = from + (to - from) * t * t * (3 - 2 * t);
      return 0;
    });
  }

  const climbStart = walk(-1.25, 3);
  expect(game.footSupport?.deck.count).toBe(14);
  const stopped = phase(1.5);
  turn(Math.PI / 2);
  const sideways = phase(1.5);
  turn(0);
  const facedUp = phase(1.5);
  const climbEnd = walk(-7, 5);
  expect(game.footSupport?.deck.platform).toBe(true);
  const landing = phase(1.5);
  const landingTurn = turn(Math.PI);
  const landingFacedDown = phase(1.5);
  const descent = walk(1.2, 6);
  const bottom = phase(1.5);
  // Compare the original framing at the same bearing. Facing downhill puts
  // the longer boom behind the pilot, just inside the first flight.
  turn(0);
  const returned = phase(1.5);
  expect(game.firstPerson).toBe(firstPerson);
  expect(game.height).toBe(40);
  return {
    frames,
    flights: [climbStart, climbEnd, descent],
    pauses: [stopped, sideways, facedUp, landing, landingFacedDown, returned, bottom],
    landingTurn,
  };
}

function span(series: readonly Frame[], field: "y" | "pitch") {
  const values = series.map((frame) => frame[field]);
  return Math.max(...values) - Math.min(...values);
}

function checkFlight(series: readonly Frame[], fps: number, label: string) {
  let checked = 0;
  let yJolt = 0;
  let pitchJolt = 0;
  for (let i = 1; i < series.length - 1; i++) {
    const a = series[i - 1]!,
      b = series[i]!,
      c = series[i + 1]!;
    // Measure interior treads, away from starts, stops and the landing lips.
    if (b.z < -3.7 || b.z > -0.8 || Math.abs(a.z - c.z) * fps < 1.6) continue;
    checked++;
    yJolt = Math.max(yJolt, Math.abs(c.y - b.y - (b.y - a.y)));
    pitchJolt = Math.max(pitchJolt, Math.abs(c.pitch - b.pitch - (b.pitch - a.pitch)));
  }
  expect(checked, label).toBeGreaterThan(fps * 0.15);
  expect(yJolt, label).toBeLessThan(0.02 * (30 / fps) + 0.001);
  expect(pitchJolt, label).toBeLessThan(0.012 * (30 / fps) + 0.001);
}

for (const [firstPerson, mech] of [
  [true, false],
  [false, false],
  [false, true],
] as const) {
  const view = firstPerson ? "first person" : mech ? "third person with wings" : "third person";
  test(`follow camera climbs, settles, turns and descends at 30/60/120 FPS in ${view}`, () => {
    const reference = route(120, firstPerson, mech);
    for (const fps of [30, 60, 120]) {
      const trace = fps === 120 ? reference : route(fps, firstPerson, mech);
      const label = `${view} at ${fps} FPS`;
      for (const [i, flight] of trace.flights.entries())
        checkFlight(flight, fps, `${label}, flight segment ${i + 1}`);

      for (const pause of trace.pauses) {
        const stable = pause.slice(-fps / 2);
        expect(span(stable, "y"), label).toBeLessThan(0.001);
        expect(span(stable, "pitch"), label).toBeLessThan(0.001);
      }
      expect(span(trace.landingTurn, "y"), label).toBeLessThan(0.001);
      expect(span(trace.landingTurn, "pitch"), label).toBeLessThan(0.001);

      const [stopped, sideways, facedUp, landing, facedDown, returned] = trace.pauses.map(
        (pause) => pause.at(-1)!,
      );
      expect(stopped!.pitch - sideways!.pitch, label).toBeGreaterThan(0.12);
      expect(facedUp!.pitch, label).toBeCloseTo(stopped!.pitch, 3);
      expect(Math.cos(sideways!.yaw - stopped!.yaw), label).toBeCloseTo(0, 5);
      expect(Math.cos(facedDown!.yaw - landing!.yaw), label).toBeCloseTo(-1, 5);
      expect(landing!.y - trace.frames[0]!.y, label).toBeCloseTo(rise, 3);
      expect(returned!.y, label).toBeCloseTo(trace.frames[0]!.y, 3);
      expect(landing!.back, label).toBeCloseTo(firstPerson ? 0 : mech ? 3.67 : 3.06, 2);

      let largestY = 0;
      let largestPitch = 0;
      const stride = simulationHz / fps;
      expect(trace.frames.length, label).toBe(1 + (reference.frames.length - 1) / stride);
      for (const [i, measured] of trace.frames.entries()) {
        const target = reference.frames[i * stride]!;
        largestY = Math.max(largestY, Math.abs(measured.y - target.y));
        largestPitch = Math.max(largestPitch, Math.abs(measured.pitch - target.pitch));
      }
      expect(largestY, label).toBeLessThan(0.055);
      expect(largestPitch, label).toBeLessThan(0.016);
    }
  });
}
