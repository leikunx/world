import { cornerStair, xiliSteps, northSteps, xiliPorch, xiliPoint } from "./xili-plan";
import { stepTop, xiliWing } from "./xili-front";
import type { Campus } from "./campus";
import { retainingEdge } from "./kindergarten-bank";
import { clippedRuns } from "./perimeter-plan";
import { walks } from "./walk-surfaces";
import { arcadeRails, terraceFlights, furongGate, residenceLines } from "./residence-lines";
import { drawWalls } from "./wall-geometry";
import { terrainHeight } from "./relief";

// The main viewer has a separate retaining wall along the last bank.
// The Blender scene uses the continuous original alignment at that seam.
export function wallRuns(web = true) {
  return clippedRuns(web ? retainingEdge : undefined);
}
export type { WallRun } from "./perimeter-plan";

export function perimeter(c: Campus) {
  const { base, finishKey, lot, ox, oz, axis, rooftop } = c;
  c.finishKey = "perimeter";
  c.rooftop = false;
  const record = !!c.scene.userData.recordLot;
  const runs = wallRuns(!record);
  if (!record) {
    // Map the clipped openings, not an unbroken polygon across the gates.
    for (const { x, z, length, yaw } of runs) {
      const a = (Math.cos(yaw) * length) / 2,
        b = (Math.sin(yaw) * length) / 2;
      c.game.walls.push([
        [x - a, z + b],
        [x + a, z - b],
      ]);
    }
    for (const [, , line] of [...residenceLines, ...arcadeRails()]) c.game.walls.push(line);
  }
  // The custom retaining wall ends at the same point on the radar.
  // Only suppress these seven panels in the street layer.
  const street = record
    ? runs
    : runs.filter((r) => r.name !== "思明西南段" || r.z <= retainingEdge[0]![1]);
  const start = c.game.obstacles.length;
  drawWalls(c, street, terrainHeight, record);
  // Rotated panels need the same sliding direction as the face on screen.
  for (let i = start; i < c.game.obstacles.length; i++) {
    const obstacle = c.game.obstacles[i]!;
    if (obstacle.outline) obstacle.wall = true;
  }
  if (!record) {
    const { x, z, yaw, lip, run, width, count, rise } = furongGate;
    c.place(x, z, yaw);
    walks(c).flight(
      c,
      0,
      lip + run * count,
      width,
      run,
      count,
      terrainHeight(x, z) + rise * count,
      rise,
    );
  }
  if (!record)
    for (const { x, z, landing, run, width, count, rise } of terraceFlights) {
      const front = landing + run * count;
      const top = terrainHeight(x, z + front) + count * rise;
      c.place(x, z, 0);
      walks(c).landing(c, 0, landing / 2, width, landing, top);
      walks(c).flight(c, 0, front, width, run, count, top, rise);
    }
  if (!record) {
    for (const stairs of [xiliSteps, northSteps, cornerStair(terrainHeight)]) {
      const { x, z, yaw, count, run, rise, width, depth } = stairs;
      c.place(x, z, yaw);
      const y = stepTop(stairs, terrainHeight);
      const length = count * run;
      walks(c).flight(c, 0, 0, width - 0.13, run, count, y, rise);
      if (depth > length) walks(c).landing(c, 0, -(depth + length) / 2, width, depth - length, y);
    }
    walks(c).terrace(
      xiliPorch.map(([u, v]) => xiliPoint(u, v)),
      stepTop(xiliSteps, terrainHeight),
    );
    c.finishKey = "residences";
    xiliWing(c, terrainHeight);
  }
  c.lot = lot;
  c.finishKey = finishKey;
  c.rooftop = rooftop;
  c.base = base;
  c.place(ox, oz, axis);
}
