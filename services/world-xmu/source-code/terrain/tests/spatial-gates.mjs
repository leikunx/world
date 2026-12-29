// Named game gates and archived modelling references. Neither provides field elevations.
import archived from "../../../data/survey/gates/locations.json";
import qunxian from "../../../test/dataset/136-群贤校门/地点.json";
import apartments from "../../../test/dataset/143-海韵学生公寓大门/地点.json";
import west from "../../../test/dataset/347-海韵学生公寓西门/地点.json";
import north from "../../../test/dataset/348-海韵北区住宅门/地点.json";
import {
  directoryPlaces,
  walkStart,
  walkTarget,
} from "../../frontend-web-ux/src/pages/home/campus-index";
import { gates } from "../../frontend-web-ux/src/pages/home/gates";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { landings } from "./spatial-entrances.mjs";

const records = [
  ["qunxian", qunxian],
  ["apartments", apartments],
  ["apartments-west", west],
  ["north", north],
];
const dist = ([x, z], [a, b]) => Math.hypot(x - a, z - b);
function select(list, by, id) {
  const found = list.filter((item) => item[by] === id);
  if (found.length !== 1) throw Error("Missing or duplicate " + id);
  return found[0];
}
function position({ x, z }) {
  if (![x, z].every(Number.isFinite)) throw Error("Invalid gate or target position");
  return [x, z];
}
export function local(gate, point) {
  const [x, z] = position(gate);
  if (!Array.isArray(point) || point.length !== 2 || ![...point, gate.yaw].every(Number.isFinite))
    throw Error("Invalid gate coordinates");
  const a = point[0] - x,
    b = point[1] - z,
    c = Math.cos(gate.yaw),
    s = Math.sin(gate.yaw);
  return [a * c - b * s, a * s + b * c];
}

export function gateCheck() {
  return records.map(([id, site]) => {
    const old = select(archived.gates, "id", id);
    const gate = select(gates, "id", id);
    const key = site.定位键;
    const place = select(directoryPlaces, "key", key);
    if (place.sourceOnly) throw Error("No walk target " + key);
    const start = position(walkStart(place));
    const snapshot = site.目录入口.length ? select(site.目录入口, "键", key).步行入口 : null;
    const current = position(gate);
    const archivedXZ = position(old);
    const ground = terrainHeight(...start);
    if (!Number.isFinite(ground)) throw Error("Missing game ground");
    return {
      id,
      site: site.编号,
      key,
      archivedXZ,
      archivedYaw: old.yaw,
      archivedSpan: old.gateSpanEstimate,
      current,
      yaw: gate.yaw,
      width: gate.width,
      shiftM: dist(archivedXZ, current),
      labelXZ: [site.位置[0], site.位置[2]],
      snapshot,
      start,
      localUV: local(gate, start),
      snapshotShiftM: snapshot ? dist(snapshot, start) : null,
      ground,
      guided: position(walkTarget(place)),
      direct: position(walkTarget(place, true)),
    };
  });
}

if (import.meta.main) {
  const rows = gateCheck();
  const placements = await landings(rows.map((r) => ({ resolved: r.key, current: r })));
  for (const row of rows) {
    const pair = placements.filter((p) => p.key === row.key);
    if (
      pair.length !== 2 ||
      pair[0].high === pair[1].high ||
      pair.some(
        (p) =>
          p.previewGapM > 1e-6 ||
          p.driftM > 1e-6 ||
          p.underground ||
          p.onOverpass ||
          p.deckLevel !== null ||
          Math.abs(p.footY - row.ground) > 1e-6,
      )
    )
      throw Error("Check entrance support " + row.key);
  }
  console.log(
    JSON.stringify(
      { frame: "SIM-1", unit: "game m", surveyed: false, fieldErrorM: null, rows, placements },
      null,
      2,
    ),
  );
}
