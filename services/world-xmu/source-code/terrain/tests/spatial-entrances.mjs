// Offline cross-check only. Never use the map label or an archive card as a door.
import { readFileSync } from "node:fs";
import base from "../../../test/dataset/索引.json";
import additions from "../../../test/dataset/增补索引.json";
import markers from "../../../data/survey/xmu-map/places.json";
import {
  directoryPlaces,
  walkStart,
  walkTarget,
} from "../../frontend-web-ux/src/pages/home/campus-index";
import { canonicalFurongPlaceKey } from "../../frontend-web-ux/src/pages/home/furong-facilities";
import { canonicalHaiyunDiningKey } from "../../frontend-web-ux/src/pages/home/haiyun-dining-address";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { EPS } from "../spatial/validate.mjs";

function indexed(items, key) {
  const map = new Map();
  for (const item of items) {
    const id = item[key];
    if (typeof id !== "string" || !id || map.has(id))
      throw Error("Missing or duplicate " + key + " " + id);
    map.set(id, item);
  }
  return map;
}

function dataset() {
  if (additions.基准版本 !== base.版本) throw Error("Dataset version mismatch");
  const records = [...base.地点, ...additions.地点].map(({ 编号, 目录 }) => {
    if (!目录.startsWith(编号 + "-") || 目录.includes("/")) throw Error("Invalid place " + 编号);
    const file = new URL("../../../test/dataset/" + 目录 + "/地点.json", import.meta.url);
    const place = JSON.parse(readFileSync(file, "utf8"));
    if (place.编号 !== 编号 || !place.坐标系.startsWith("SIM-1"))
      throw Error("Recheck place " + 编号);
    return place;
  });
  indexed(records, "编号");
  return records;
}
function pair(v) {
  if (!Array.isArray(v) || v.length !== 2 || !Number.isFinite(v[0]) || !Number.isFinite(v[1]))
    throw Error("Invalid XZ");
  return [...v];
}
const xz = ({ x, z }) => pair([x, z]);
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function entries(records = dataset()) {
  const owners = indexed(records, "定位键");
  const targets = indexed(directoryPlaces, "key");
  const original = indexed(markers, "key");
  const anchors = records.flatMap((p) => (p.目录入口 ?? []).map((a) => ({ ...a, group: p.编号 })));
  return [...indexed(anchors, "键").values()].map((anchor) => {
    const key = anchor.键;
    const resolved = canonicalHaiyunDiningKey(canonicalFurongPlaceKey(key));
    const p = targets.get(resolved);
    if (!p) throw Error("Unresolved key " + key);
    const snapshot = pair(anchor.步行入口);
    const raw = original.has(key) ? pair(original.get(key).walk) : null;
    const record = {
      group: anchor.group,
      site: owners.get(key)?.编号 ?? null,
      key,
      resolved,
      grade: anchor.等级,
      raw,
      snapshot,
      rawToSnapshotM: raw ? gap(raw, snapshot) : null,
      sourceOnly: Boolean(p.sourceOnly),
      noStamp: Boolean(p.noStamp),
    };
    if (record.sourceOnly) return { ...record, current: null };
    const start = xz(walkStart(p));
    const target = walkTarget(p);
    const guided = xz(target),
      direct = xz(walkTarget(p, true));
    const current = {
      start,
      guided,
      direct,
      reference: target.reference?.label ?? null,
      snapshotToStartM: gap(snapshot, start),
      guidedToStartM: gap(guided, start),
      directToStartM: gap(direct, start),
    };
    return { ...record, current };
  });
}

// Check direct placement only. The walking guide can intentionally stop outside.
export async function landings(rows) {
  const targets = indexed(directoryPlaces, "key");
  const keys = new Set(rows.filter((r) => r.current).map((r) => r.resolved));
  if (!keys.size) return [];
  const { campusGame } = await import("../../frontend-web-ux/tests/campus-fixture");
  const checks = [];
  for (const high of [false, true]) {
    const game = campusGame(high);
    for (const key of keys) {
      const p = targets.get(key);
      if (!p || p.sourceOnly) throw Error("Cannot place " + key);
      const start = walkStart(p);
      const preview = game.teleportLanding(start, start.yaw);
      if (!preview || !game.walkTo(start, start.yaw)) throw Error("No direct landing " + key);
      const position = xz(game.player),
        support = game.footSupport;
      const groundY = terrainHeight(...position),
        footY = game.height;
      if (![footY, groundY].every(Number.isFinite)) throw Error("Invalid height " + key);
      checks.push({
        key,
        high,
        position,
        previewGapM: gap(xz(preview), position),
        driftM: gap(xz(start), position),
        groundY,
        footY,
        deckLevel: support?.floor ?? null,
        underground: game.underground,
        onOverpass: game.onOverpass,
      });
    }
  }
  return checks;
}

export function summary(rows) {
  const active = rows.filter((r) => r.current);
  const offsets = active.map((r) => r.current.snapshotToStartM);
  return {
    rows: rows.length,
    staticMap: rows.filter((r) => r.raw).length,
    aliases: rows.filter((r) => r.key !== r.resolved).length,
    sourceOnly: rows.length - active.length,
    withStart: active.length,
    keys: new Set(active.map((r) => r.resolved)).size,
    distinctStarts: new Set(active.map((r) => r.current.start.join(","))).size,
    snapshotChanges: [EPS, 0.01, 1, 10, 20, 50].map((limitM) => ({
      limitM,
      above: offsets.filter((v) => v > limitM).length,
    })),
    guidedChanges: active.filter((r) => r.current.guidedToStartM > EPS).length,
    directChanges: active.filter((r) => r.current.directToStartM > EPS).length,
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const selected = args.filter((s) => !["--all", "--place"].includes(s));
  const rows = entries();
  const match = (r, s) => [r.key, r.group, r.site].includes(s);
  for (const key of selected)
    if (!rows.some((r) => match(r, key))) throw Error("No catalogue anchor " + key);
  const subset = selected.length ? rows.filter((r) => selected.some((k) => match(r, k))) : rows;
  const result = {
    version: [base.版本, additions.版本],
    frame: "SIM-1",
    unit: "game m",
    fieldMeasurement: false,
    fieldErrorM: null,
    walkVerified: false,
    summary: summary(subset),
    rows: selected.length || args.includes("--all") ? subset : undefined,
    placements: args.includes("--place") ? await landings(subset) : undefined,
  };
  console.log(JSON.stringify(result, null, 2));
}
