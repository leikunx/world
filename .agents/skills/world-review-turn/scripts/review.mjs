import { keyPattern, root, snapshot, withStore } from "./metrics.mjs";

// Only a small, closed vocabulary may reach long-term storage. Free text,
// excerpts, command lines, ticket values and workspace names are not accepted.
const fields = {
  category: "answer code dataset docs skill verify release other",
  signals: "request correction repeat clarification constraint preference oneoff status",
  practice: "reuse scope early-check focused-test parallel compare verify handoff none",
  cost: "reread rerun broad-test wait overlap retry rework serial missed-input none unknown",
  change: "reuse batch narrow parallel script test skill agents propose observe none",
  verification: "pass fail pending na",
};
const options = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.split(" ")]));
function parse(values) {
  if (values.length !== Object.keys(fields).length) throw Error();
  const result = {};
  for (const [i, name] of Object.keys(fields).entries()) {
    const multiple = !["category", "verification"].includes(name);
    const codes = [...new Set(values[i].split(","))];
    if (!codes.every(code => options[name].includes(code)) || (codes.length > 1 &&
        (!multiple || codes.some(code => ["none", "unknown"].includes(code))))) throw Error();
    result[name] = multiple ? codes : codes[0];
  }
  return result;
}

function median(rows, field) {
  const all = rows.map(r => r[field]).filter(Number.isFinite).sort((a,b) => a-b);
  if (!all.length) return null;
  return (all[Math.floor(all.length / 2)] + all[Math.floor((all.length - 1) / 2)]) / 2;
}

function history(db, category) {
  if (!options.category.includes(category)) throw Error();
  const recent = db.query("SELECT data FROM history WHERE category = ? ORDER BY n DESC LIMIT 20")
    .all(category).map(r => JSON.parse(r.data));
  return {
    category, samples: recent.length, medianElapsedMs: median(recent, "elapsedMs"),
    medianObservedToolMs: median(recent, "observedToolMs"), medianCalls: median(recent, "calls"),
    medianRepeats: median(recent, "repeats"), recent: recent.slice(0, 3),
  };
}

export function review(args, base = root, now = Date.now()) {
  const [op, ticket, ...rest] = args;
  const past = op === "history";
  if (past ? !options.category.includes(ticket) : !["finish", "show"].includes(op) || !keyPattern.test(ticket)) throw Error();
  if (op !== "finish" && rest.length) throw Error();
  const verdict = op === "finish" && parse(rest);
  return withStore(base, false, db => {
    if (past) return history(db, ticket);
    const row = db.query("SELECT state FROM active WHERE ticket = ?").get(ticket);
    if (!row) return;
    const state = JSON.parse(row.state);
    if (state.receipt) return { recorded: true, duplicate: true };
    const measures = snapshot(state, now);
    if (op === "show") return measures;
    const previous = history(db, verdict.category);
    const data = { ...measures, ...verdict };
    const added = db.query("INSERT INTO history (category, data) VALUES (?, ?)").run(verdict.category, JSON.stringify(data));
    state.receipt = Number(added.lastInsertRowid);
    db.query("UPDATE active SET state = ? WHERE ticket = ?").run(JSON.stringify(state), ticket);
    return { recorded: true, data, previous };
  });
}

if (import.meta.main) {
  try {
    const out = review(Bun.argv.slice(2));
    console.log(JSON.stringify(out ?? { recorded: false, reason: "无活动记录或复盘码已更新，本次不落盘" }));
  } catch {
    console.error("复盘未写入。请核对字段和本机权限，不要为记录而重复执行任务。", JSON.stringify(fields));
    process.exitCode = 1;
  }
}
