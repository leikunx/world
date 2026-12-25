// Emit local study geometry for Blender. The input is original geometry only.
// No validation images, captions or assertions are read into the client.
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { Layout, Stand } from "../../frontend-web-ux/src/indoor/layout";
import { interiors } from "../../frontend-web-ux/src/indoor/catalogue";
import { spawn } from "../../frontend-web-ux/src/indoor/motion";
const [target, ...ids] = process.argv.slice(2);
assert(target && ids.length);
const dir = resolve(target);
await mkdir(dir, { recursive: true });
// An interconnected floor has one master and several entry points. Group
// only byte-identical geometry, support, collision and lens-height data.
type Member = {
  id: string;
  name: string;
  section: string;
  stations: Stand[];
  walkStart?: Layout["walkStart"];
  alternateEntries?: Layout["alternateEntries"];
};
const masters = new Map<string, { room: Layout; members: Member[] }>();
for (const id of ids) {
  const item = interiors.find((a) => a.id === id);
  assert(item, id);
  const world = await item.load(id);
  assert.equal(item.id, world.id);
  assert(world.stations.length || world.walkStart);
  if (world.walkStart) spawn(world);
  if (world.alternateEntries) {
    assert(world.walkStart && world.stations.length === 0, "Use distinct local entry indices");
    for (const index of world.alternateEntries.keys()) spawn(world, index + 1);
  }
  for (const i of world.stations.keys()) spawn(world, i);
  // Orientation chosen for a narrow display only affects the user interface.
  const {
    stations,
    walkStart,
    alternateEntries,
    portraitArrival: _arrival,
    id: code,
    ...geometry
  } = world;
  const hash = createHash("sha256").update(JSON.stringify(geometry)).digest("hex");
  if (!masters.has(hash)) masters.set(hash, { room: world, members: [] });
  masters.get(hash)!.members.push({
    id: code,
    name: item.name,
    section: item.section,
    stations,
    walkStart,
    alternateEntries,
  });
  console.log(
    item.id,
    item.name,
    world.pieces.length,
    world.stops.length,
    world.stations.map((s) => s.photo).join(","),
  );
}
const summary = [];
for (const [hash, { room, members }] of masters) {
  const stations = members.flatMap((m) => m.stations);
  assert.equal(new Set(stations.map((s) => s.photo)).size, stations.length);
  const name = members.map((m) => m.id + " " + m.name).join("、");
  await writeFile(
    join(dir, room.id + ".json"),
    JSON.stringify({ ...room, section: members[0]!.section, name, stations, members, hash }),
    { flag: "wx" },
  );
  summary.push({ master: room.id, hash, members });
}
await writeFile(join(dir, "groups.json"), JSON.stringify(summary, null, 2) + "\n", { flag: "wx" });
