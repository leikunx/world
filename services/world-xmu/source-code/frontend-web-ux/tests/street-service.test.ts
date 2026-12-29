import { expect, test } from "bun:test";
import { network } from "../src/pages/home/transit-path";
import { lines } from "../src/pages/home/transit-lines";
import {
  Fleet,
  fullService,
  overlaps,
  coachPose,
  destination,
} from "../src/pages/home/transit-fleet";
import { terrainHeight } from "../src/pages/home/relief";
import { spawn } from "../src/pages/home/geography";

const { routes } = network();
const active = lines.filter((l) => l.service !== "限行绕行");

function verifyFleet(reference: boolean) {
  const player = [spawn.player, spawn.car].map((p, i) => ({
    ...p,
    y: terrainHeight(p.x, p.z),
    dx: Math.sin(p.yaw),
    dz: -Math.cos(p.yaw),
    half: i ? 2.29 : 0.32,
    width: i ? 1.06 : 0.32,
  }));
  const fleet = new Fleet(routes, player, [], reference ? fullService : undefined);
  expect(fleet.buses).toHaveLength(reference ? 101 : 91);
  for (const line of active) {
    const n = fleet.buses.filter((b) => b.track.line === line).length;
    if (reference) {
      expect(n).toBe(line.service === "常规" || line.service === "校内" ? 3 : 2);
      continue;
    }
    const core =
      line.service === "校内" ||
      ["1", "2", "20", "21", "22", "29", "45", "47", "48", "52", "86", "87", "92", "96"].includes(
        line.number,
      );
    const terminalOnly = ["32", "B9", "B100", "J105", "鹭岛观光夜游线"].includes(line.number);
    expect(n, line.number).toBe(terminalOnly ? 1 : core ? 3 : 2);
    if (terminalOnly) {
      const runs = routes.filter((r) => r.line === line);
      expect(runs).toHaveLength(1);
      expect(runs[0]!.calls).toHaveLength(1);
      expect(runs[0]!.loop).toBe(false);
    }
  }
  const served = new Set<string>();
  const seconds = Number(process.env.XMU_BUS_SECONDS ?? 480);
  let visits = 0,
    completed = 0;
  for (let i = 0; i < seconds * 10; i++) {
    fleet.advance(0.1, player);
    for (const b of fleet.buses) {
      if (b.away) continue;
      if (b.wait && b.previous !== b.s) {
        const c = b.track.calls[b.next - 1]!;
        expect(b.s).toBeCloseTo(c.s, 4);
        expect(b.speed).toBe(0);
        expect(b.wait).toBeGreaterThanOrEqual(5);
        expect(destination(b).length).toBeGreaterThan(0);
        served.add(b.track.line.number + "/" + c.id);
        visits++;
      }
      if (i % 10) continue;
      if (player.some((p) => overlaps(b.pose, p))) throw Error("车辆侵入出生点 " + b.index);
      for (let k = 0; k < b.index; k++) {
        const a = fleet.buses[k]!;
        if (!a.away && overlaps(b.pose, a.pose))
          throw Error("车辆重叠 " + a.index + " / " + b.index);
      }
    }
  }
  for (const b of fleet.buses) {
    completed += b.trips;
    const p = coachPose(b.track, b.s, b.scale);
    expect(Number.isFinite(p.dx + p.dz + p.y)).toBe(true);
    if (seconds >= 10800) expect(b.trips).toBeGreaterThan(0);
  }
  expect(completed).toBeGreaterThan(35);
  expect(visits).toBeGreaterThan(150);
  if (seconds >= 10800)
    for (const r of routes)
      if (r.line.service !== "限行绕行") {
        for (const c of r.calls) expect(served.has(r.line.number + "/" + c.id)).toBe(true);
      }
}

test(
  "多车错开发车、停车、避让并完成往返，离场车辆也有有效的车轴切线",
  () => verifyFleet(true),
  150000,
);
test("常态配车保留全部方向、停车、让行、往返与离场车轴检查", () => verifyFleet(false), 150000);
