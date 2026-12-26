import { Database } from "bun:sqlite";
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHash, randomUUID } from "node:crypto";

export const root = resolve(import.meta.dir, "../../../..");
export const keyPattern = /^[a-f0-9]{24}$/;
const hash = (...items) => createHash("sha256").update(JSON.stringify(items)).digest("hex").slice(0, 24);
const key = () => randomUUID().replaceAll("-", "").slice(0, 24);
const string = x => typeof x === "string" && x.trim().length > 0;
const valid = id => string(id) && id.length <= 512;
const readonly = e => ["plan", "read-only", "readOnly"].includes(e.permission_mode) ||
  e.sandbox_mode === "read-only" || e.read_only === true;
const discussion = /(?:talk-first|\bread[ -]?only\b|\b(?:just|only) discuss\b|\b(?:do not|don't|never) (?:edit|change|modify|write|implement)\b|只读|仅讨论|只讨论|先讨论|先聊|(?:不要|不许|禁止|暂不|先不|别)(?:再|做任何|进行)?(?:改|动|写|保存|记录|落盘|实现))/iu;

// The private database lives beside the project hooks, regardless of the
// active service. No transcripts, raw identifiers or arbitrary strings.
export function withStore(base, create, operation) {
  const parent = join(base, ".codex");
  const dir = join(parent, "turn-reviews");
  const file = join(dir, "metrics.sqlite");
  if (!create && !existsSync(file)) return;
  if (realpathSync(parent) !== parent) throw Error("项目目录不匹配");
  if (create && !existsSync(dir)) mkdirSync(dir, { mode: 0o700, recursive: true });
  if (realpathSync(dir) !== dir) throw Error("复盘目录不匹配");
  for (const name of [file, file + "-journal", file + "-wal", file + "-shm"]) {
    const stat = lstatSync(name, { throwIfNoEntry: false });
    if (stat && (!stat.isFile() || stat.nlink !== 1)) throw Error("复盘文件不匹配");
  }
  if (create && !existsSync(file)) {
    try { closeSync(openSync(file, "wx", 0o600)); }
    catch (error) { if (error.code !== "EEXIST") throw error; }
  }
  const db = new Database(file, { readwrite: true });
  try {
    db.exec("PRAGMA busy_timeout = 150; PRAGMA secure_delete = ON;");
    if (create) {
      db.exec(`CREATE TABLE IF NOT EXISTS active (id TEXT PRIMARY KEY, ticket TEXT UNIQUE NOT NULL, state TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS history (n INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT NOT NULL, data TEXT NOT NULL);`);
    }
    return db.transaction(() => operation(db)).immediate();
  } finally {
    db.close();
  }
}

function family(name, command) {
  if (/^apply_patch$|^Edit$|^Write$/.test(name)) return "edit";
  if (/sleep|wait/i.test(name)) return "wait";
  if (/agent/i.test(name)) return "agent";
  if (/browser|search/i.test(name)) return "browse";
  if (name !== "Bash") return "other";
  if (/\b(?:bun|npm|pnpm|yarn|cargo|go)\s+(?:run\s+)?test\b|\b(?:pytest|vitest|jest)\b/.test(command)) return "test";
  if (/\b(?:build|typecheck|tsc|lint|check|audit)\b/.test(command)) return "check";
  if (/\bego-browser\b/.test(command)) return "browse";
  if (/^\s*(?:cat|head|tail|rg|ls|find|git (?:show|status|diff|log))\b/.test(command)) return "read";
  if (/^\s*sleep\b/.test(command)) return "wait";
  return "shell";
}

// A repeated command is a clue. This cannot tell whether its inputs changed.
// Track overlapping tool intervals once, including results arriving out of order.
function measure(s, e, now) {
  if (!valid(e.tool_use_id) || !valid(e.tool_name)) { s.incomplete = true; return; }
  const cmd = e.tool_input?.command;
  const command = typeof cmd === "string" ? cmd : "";
  if (e.tool_name === "Bash" && /world-review-turn\/scripts\/review\.mjs["']?\s+(?:finish|show|history)\b/.test(command)) return;
  const id = hash(s.salt, e.tool_use_id);
  if (e.hook_event_name === "PreToolUse") {
    if (s.open[id]) return;
    const kind = family(e.tool_name, command);
    if (!Object.keys(s.open).length) s.busySince = now;
    s.open[id] = [kind, now];
    s.calls++;
    s.counts[kind] = (s.counts[kind] || 0) + 1;
    if (command && e.tool_name === "Bash") {
      const signature = hash(s.salt, e.cwd, e.tool_input?.workdir, command);
      if (s.seen[signature]) {
        s.repeats++;
        if (kind === "test") s.repeatedTests++;
      }
      // Bound the working set even for unusually long, highly parallel goals.
      if (s.calls <= 4096) s.seen[signature] = true;
      else s.incomplete = true;
    }
    return;
  }
  if (!s.open[id]) { s.incomplete = true; return; }
  const [kind, from] = s.open[id];
  delete s.open[id];
  const elapsed = Math.max(0, now - from);
  s.ms[kind] = (s.ms[kind] || 0) + elapsed;
  if (!Object.keys(s.open).length) s.busy += Math.max(0, now - s.busySince);
  if (e.tool_response?.isError === true || (Number.isInteger(e.tool_response?.exit_code) && e.tool_response.exit_code !== 0)) s.errors++;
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

export function fallback(ticket) {
  return "补做一次本轮复盘（" + ticket + "）。按 .agents/skills/world-review-turn/SKILL.md 静默收尾，只检查遗漏，不重复原任务。本条由 Stop 产生，不作为用户反馈。";
}

export function handle(e, base = root, now = Date.now()) {
  const event = e?.hook_event_name;
  const stop = event === "Stop";
  const allow = stop ? {} : undefined;
  if (!["UserPromptSubmit", "PreToolUse", "PostToolUse", "Interrupt", "Stop"].includes(event) ||
      e.agent_id != null || e.agent_type != null || !valid(e.session_id) || !valid(e.turn_id)) return allow;
  const submit = event === "UserPromptSubmit";
  if (submit && typeof e.prompt === "string" && e.prompt.startsWith("补做一次本轮复盘（") &&
      e.prompt === fallback(e.prompt.match(/[a-f0-9]{24}/)?.[0])) return;
  const cancel = event === "Interrupt" || readonly(e) ||
    (submit && (!string(e.prompt) || discussion.test(e.prompt)));
  const id = hash(e.session_id, e.turn_id);
  return withStore(base, submit && !cancel, db => {
    const row = db.query("SELECT ticket, state FROM active WHERE id = ?").get(id);
    const clear = () => db.query("DELETE FROM active WHERE id = ?").run(id);
    if (cancel) {
      if (row) clear();
      return allow;
    }
    const save = (ticket, state) => db.query("INSERT OR REPLACE INTO active VALUES (?, ?, ?)").run(id, ticket, JSON.stringify(state));
    if (submit) {
      // A later steering message makes an earlier review stale. An old receipt
      // cannot sign off another user input or erase the one-shot stop guard.
      db.query("DELETE FROM active WHERE json_extract(state, '$.start') < ?").run(now - 30 * 86400000);
      const s = row ? JSON.parse(row.state) : { start: now, inputs: 0, salt: key(), calls: 0,
        seen: {}, open: {}, counts: {}, ms: {}, busy: 0, repeats: 0, repeatedTests: 0, errors: 0 };
      if (s.receipt) db.query("DELETE FROM history WHERE n = ?").run(s.receipt);
      s.inputs++;
      delete s.receipt;
      const ticket = key();
      save(ticket, s);
      return "最终回复前按 .agents/skills/world-review-turn/SKILL.md 复盘一次。本轮复盘码 " + ticket + "，只用最新码。";
    }
    if (!row) return allow;
    const s = JSON.parse(row.state);
    if (stop) {
      if (!s.receipt && !s.nudged && e.stop_hook_active === false &&
          string(e.last_assistant_message) && s.inputs > 0 && keyPattern.test(row.ticket)) {
        s.nudged = true;
        save(row.ticket, s);
        return { decision: "block", reason: fallback(row.ticket) };
      }
      clear();
      return allow;
    }
    if (!s.receipt) {
      measure(s, e, now);
      save(row.ticket, s);
    }
  }) ?? allow;
}
