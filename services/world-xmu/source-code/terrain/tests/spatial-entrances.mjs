// Offline cross-check only. Never use the map label or an archive card as a door.
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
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
    const label = anchor.图签位置;
    if (!Array.isArray(label) || label.length !== 3 || ![...label].every(Number.isFinite))
      throw Error("Invalid label " + key);
    const raw = original.has(key) ? pair(original.get(key).walk) : null;
    const record = {
      group: anchor.group,
      site: owners.get(key)?.编号 ?? null,
      key,
      resolved,
      grade: anchor.等级,
      label: [...label],
      raw,
      snapshot,
      rawToSnapshotM: raw ? gap(raw, snapshot) : null,
      sourceOnly: Boolean(p.sourceOnly),
      noStamp: Boolean(p.noStamp),
    };
    if (record.sourceOnly) return { ...record, current: null };
    const start = xz(walkStart(p));
    const target = walkTarget(p),
      visit = walkTarget(p, true);
    const guided = xz(target),
      direct = xz(visit);
    const current = {
      start,
      guided,
      direct,
      guidedFacing: target.entrance ? xz(target.entrance) : null,
      directFacing: visit.entrance ? xz(visit.entrance) : null,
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

// sample(..., 0) already chooses one result from the exterior and first floor.
// Query upper floors separately. Do not replace a missing floor with terrain.
export function deckColumn(walks, point) {
  const [x, z] = pair(point);
  const levels = [];
  for (const query of [0, 2, 3, 4, 5, 6, 7, 8]) {
    const hit = walks.sample(x, z, query);
    if (!hit) continue;
    if (
      !Number.isFinite(hit.y) ||
      (query === 0 ? hit.floor !== 0 && hit.floor !== 1 : hit.floor !== query)
    )
      throw Error("Invalid deck result at " + point);
    levels.push({ floor: hit.floor, y: hit.y });
  }
  return levels;
}

// Compare roles at the same XZ independently of where the character can stand.
export function deckReport(rows, walks) {
  const counts = {};
  const columns = [];
  for (const { key, current, label, raw, snapshot } of rows) {
    if (!current) continue;
    const { start, guided, direct, guidedFacing, directFacing } = current;
    const points = {
      label: [label[0], label[2]],
      raw,
      snapshot,
      start,
      guided,
      direct,
      guidedFacing,
      directFacing,
    };
    for (const [role, point] of Object.entries(points)) {
      if (!point) continue;
      const hits = deckColumn(walks, point);
      const count = (counts[role] ??= { checked: 0, multiple: 0, upperOnly: 0 });
      count.checked++;
      if (hits.length > 1) count.multiple++;
      if (hits.length && hits[0].floor > 1) count.upperOnly++;
      columns.push({ key, role, point, hits });
    }
  }
  return { counts, columns };
}

async function compareDecks(rows, details) {
  if (!rows.some((r) => r.current)) return { counts: {}, columns: [] };
  const { campusGame } = await import("../../frontend-web-ux/tests/campus-fixture");
  const low = deckReport(rows, campusGame(false).walks);
  const high = deckReport(rows, campusGame(true).walks);
  if (!isDeepStrictEqual(low, high)) throw Error("Deck columns differ between detail levels");
  if (!details) low.columns = low.columns.filter((c) => c.hits.some((h) => h.floor > 1));
  return low;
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
  const selected = args.filter((s) => !["--all", "--place", "--levels"].includes(s));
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
    decks: args.includes("--levels")
      ? await compareDecks(subset, selected.length > 0 || args.includes("--all"))
      : undefined,
  };
  console.log(JSON.stringify(result, null, 2));
}
