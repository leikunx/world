import { Database } from "bun:sqlite";
import { existsSync, lstatSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";

export const root = resolve(import.meta.dir, "../../../..");
export const keyPattern = /^[a-f0-9]{24}$/;
const hash = (...items) => createHash("sha256").update(JSON.stringify(items)).digest("hex").slice(0, 24);
const string = x => typeof x === "string" && x.trim().length > 0;
const valid = id => string(id) && id.length <= 512;

// Only legacy sessions have a review database. New invocations never create one.
export function withStore(base, operation) {
  const parent = join(base, ".codex");
  const dir = join(parent, "turn-reviews");
  const file = join(dir, "metrics.sqlite");
  if (!existsSync(file)) return;
  if (realpathSync(parent) !== parent) throw Error("项目目录不匹配");
  if (realpathSync(dir) !== dir) throw Error("复盘目录不匹配");
  for (const name of [file, file + "-journal", file + "-wal", file + "-shm"]) {
    const stat = lstatSync(name, { throwIfNoEntry: false });
    if (stat && (!stat.isFile() || stat.nlink !== 1)) throw Error("复盘文件不匹配");
  }
  const db = new Database(file, { readwrite: true });
  try {
    db.exec("PRAGMA busy_timeout = 150; PRAGMA secure_delete = ON;");
    return db.transaction(() => operation(db)).immediate();
  } finally {
    db.close();
  }
}

export function snapshot(s, now = Date.now()) {
  const incomplete = s.incomplete || !!Object.keys(s.open).length;
  return {
    inputs: s.inputs, elapsedMs: Math.max(0, now - s.start),
    observedToolMs: !incomplete && s.calls ? s.busy : null,
    calls: s.calls, counts: s.counts, cumulativeMs: s.ms, repeats: s.repeats,
    repeatedTests: s.repeatedTests, observedErrors: s.errors, incomplete: !!incomplete,
  };
}

export function handle(event, base = root) {
  if (event?.hook_event_name !== "Interrupt" || event.agent_id != null || event.agent_type != null ||
      !valid(event.session_id) || !valid(event.turn_id)) return;
  const id = hash(event.session_id, event.turn_id);
  withStore(base, db => db.query("DELETE FROM active WHERE id = ?").run(id));
}
