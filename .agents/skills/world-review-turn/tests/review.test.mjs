import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { handle, root } from "../scripts/metrics.mjs";
import { review } from "../scripts/review.mjs";

const secret = "do-not-store-真实内容";
const start = { session_id: "session-" + secret, turn_id: "turn-" + secret,
  hook_event_name: "UserPromptSubmit", prompt: "修订图片筛选 " + secret, permission_mode: "default" };
const stop = { session_id: start.session_id, turn_id: start.turn_id, hook_event_name: "Stop",
  last_assistant_message: secret, stop_hook_active: false, permission_mode: "default" };
const ticket = "a".repeat(24);
const other = "b".repeat(24);
const interrupt = { ...stop, hook_event_name: "Interrupt" };
const finish = ticket => ["finish", ticket, "dataset", "request,correction", "reuse,focused-test",
  "rerun", "script,test", "pass"];
const tool = (id, command = "bun test " + secret, phase = "PreToolUse") => ({
  turn_id: start.turn_id, session_id: start.session_id, cwd: "/private/" + secret,
  hook_event_name: phase, tool_use_id: id, tool_name: "Bash",
  tool_input: { command }, tool_response: { stdout: secret },
});
const post = id => tool(id, undefined, "PostToolUse");

function fixture(run) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "world review ")));
  const storage = join(base, ".codex", "turn-reviews");
  mkdirSync(join(base, ".codex"));
  try {
    return run({
      base, storage, send: e => handle(e, base),
      seed(key = ticket, session = start.session_id, fields = {}) {
        mkdirSync(storage, { recursive: true });
        const db = new Database(join(storage, "metrics.sqlite"));
        try {
          db.exec(`CREATE TABLE IF NOT EXISTS active (id TEXT PRIMARY KEY, ticket TEXT UNIQUE NOT NULL, state TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS history (n INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT NOT NULL, data TEXT NOT NULL);`);
          const id = createHash("sha256").update(JSON.stringify([session, start.turn_id])).digest("hex").slice(0, 24);
          const state = { start: 100, inputs: 1, calls: 0, open: {}, counts: {}, ms: {}, busy: 0,
            repeats: 0, repeatedTests: 0, errors: 0, ...fields };
          db.query("INSERT INTO active VALUES (?, ?, ?)").run(id, key, JSON.stringify(state));
        } finally {
          db.close();
        }
      },
      cli: (args, at = 500) => review(args, base, at),
      checkPrivacy() {
        for (const filename of readdirSync(storage)) {
          const bytes = readFileSync(join(storage, filename));
          for (const text of [secret, "bun test", "/private/", start.session_id, start.turn_id]) {
            expect(bytes.includes(Buffer.from(text))).toBe(false);
          }
        }
      },
    });
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}

test("普通输入、工具调用和回复结束不触发复盘或创建数据库", () =>
  fixture(({ storage, send, cli }) => {
    for (const event of [start, tool("test"), post("test"), stop, interrupt, null, {}]) {
      expect(send(event)).toBeUndefined();
    }
    expect(cli(["history", "answer"])).toBeUndefined();
    expect(cli(finish(ticket))).toBeUndefined();
    expect(existsSync(storage)).toBe(false);
  }));

test("已有记录也不注入复盘码、不阻止回复、不更新工具统计", () =>
  fixture(({ storage, send, seed, checkPrivacy }) => {
    seed();
    const file = join(storage, "metrics.sqlite");
    const before = readFileSync(file);
    for (const e of [start, { ...start, prompt: "请继续" }, tool("test"), post("test"), stop, stop]) {
      expect(send(e)).toBeUndefined();
    }
    expect(readFileSync(file)).toEqual(before);
    checkPrivacy();
  }));

test("只清理对应主会话的中断记录，保留历史和并行会话", () =>
  fixture(({ seed, send, cli }) => {
    seed();
    seed(other, "other");
    expect(cli(finish(ticket)).recorded).toBe(true);
    for (const invalid of [{ agent_id: "child" }, { agent_type: "worker" }, { turn_id: null },
      { turn_id: "other" }, { session_id: "" }, { session_id: "x".repeat(513) }]) {
      send({ ...interrupt, ...invalid });
    }
    expect(cli(finish(ticket)).duplicate).toBe(true);
    send(interrupt);
    send(interrupt);
    expect(cli(["show", ticket])).toBeUndefined();
    expect(cli(["show", other]).inputs).toBe(1);
    expect(cli(["history", "dataset"]).samples).toBe(1);
  }));

test("允许手动完成已有复盘，重复登记不增加历史样本", () =>
  fixture(({ seed, cli, checkPrivacy }) => {
    seed(ticket, start.session_id, { inputs: 2 });
    expect(cli(["show", ticket], 600).inputs).toBe(2);
    const result = cli(finish(ticket), 650);
    expect(result.data).toMatchObject({ elapsedMs: 550, calls: 0, observedToolMs: null });
    expect(result.previous.samples).toBe(0);
    expect(cli(finish(ticket), 680).duplicate).toBe(true);
    expect(cli(["history", "dataset"]).samples).toBe(1);
    expect(cli(["history", "docs"]).samples).toBe(0);
    checkPrivacy();
  }));

test("旧统计保留原有耗时，缺少配对的数据不当作零值", () =>
  fixture(({ seed, cli }) => {
    seed(ticket, start.session_id, { calls: 4, counts: { test: 2, read: 1, wait: 1 }, busy: 200,
      ms: { test: 205, read: 30, wait: 50 }, repeats: 1, repeatedTests: 1, errors: 1 });
    seed(other, "other", { calls: 1, open: { unfinished: ["read", 101] } });
    expect(cli(finish(ticket)).data).toMatchObject({ calls: 4, cumulativeMs: { test: 205, read: 30, wait: 50 },
      observedToolMs: 200, repeats: 1, repeatedTests: 1, observedErrors: 1, incomplete: false });
    expect(cli(finish(other), 600).data).toMatchObject({ observedToolMs: null, incomplete: true });
    const stats = cli(["history", "dataset"]);
    expect(stats.medianObservedToolMs).toBe(200);
    expect(stats.medianElapsedMs).toBe(450);
    expect(JSON.stringify(stats)).not.toContain(ticket);
  }));

test("不录入自由文本、错误代号或未完成记录", () =>
  fixture(({ seed, cli, checkPrivacy }) => {
    seed();
    const args = finish(ticket);
    for (let i = 1; i < args.length; i++) expect(() => cli(args.with(i, secret))).toThrow();
    expect(() => cli(args.slice(0, -1))).toThrow();
    expect(() => cli(args.with(5, "unknown,overlap"))).toThrow();
    expect(cli(["history", "dataset"]).samples).toBe(0);
    checkPrivacy();
  }));

const folder = ".agents/skills/world-review-turn";
const read = file => readFileSync(join(root, file), "utf8");
const { hooks } = JSON.parse(read(".codex/hooks.json"));

test("工作流程改进和任务复盘只保留一个显式调用入口", () => {
  const name = "world-review-turn";
  const metadata = Bun.YAML.parse(read(`${folder}/agents/openai.yaml`));
  const frontmatter = Bun.YAML.parse(read(`${folder}/SKILL.md`).split("---")[1]);
  expect(frontmatter.name).toBe(name);
  expect(metadata.interface.display_name).toBe(name);
  expect(metadata.policy.allow_implicit_invocation).toBe(false);
  expect(existsSync(join(root, ".agents/skills/world-improve-workflow/SKILL.md"))).toBe(false);
  const instructions = read("AGENTS.md");
  expect(instructions).not.toContain("world-improve-workflow");
  expect(instructions).not.toContain(name);
});

test("项目只保留一个中断清理命令，遵守 Codex 的三秒中断时限", () => {
  expect(Object.keys(hooks)).toEqual(["Interrupt"]);
  const commands = hooks.Interrupt.flatMap(group => group.hooks);
  expect(commands).toHaveLength(1);
  expect(commands[0].type).toBe("command");
  expect(commands[0].command).toContain("world-review-turn/scripts/hook.mjs");
  expect(commands[0].timeout).toBe(3);
});

test("旧会话的输入和结束命令保持静默，仅中断会清理已有记录", () =>
  fixture(({ base, storage, seed, cli }) => {
    cpSync(join(root, folder, "scripts"), join(base, folder, "scripts"), { recursive: true });
    const nested = join(base, "services", "school");
    mkdirSync(nested, { recursive: true });
    expect(Bun.spawnSync(["git", "init", "-q"], { cwd: base }).exitCode).toBe(0);
    const [hook] = hooks.Interrupt[0].hooks;
    function run(e, cwd = nested) {
      const result = Bun.spawnSync(["/bin/sh", "-c", hook.command], {
        cwd, stdin: Buffer.from(typeof e === "string" ? e : JSON.stringify(e)), timeout: hook.timeout * 1000,
      });
      expect(result.exitCode).toBe(0);
      expect(result.stderr.toString()).toBe("");
      expect(result.stdout.toString()).toBe("");
    }

    for (const e of ["{", start, tool("foo"), post("foo"), stop, interrupt]) run(e);
    expect(existsSync(storage)).toBe(false);

    // Simulate an existing session with a review outstanding before the change.
    seed();
    run(start, base);
    run(stop);
    run({ ...interrupt, session_id: "other" });
    expect(cli(["show", ticket]).inputs).toBe(1);
    run(interrupt);
    expect(cli(["show", ticket])).toBeUndefined();
    seed(other);
    run(interrupt, base);
    expect(cli(["show", other])).toBeUndefined();

    writeFileSync(join(storage, "metrics.sqlite"), "broken");
    run(interrupt);
    rmSync(storage, { recursive: true });
    symlinkSync(nested, storage);
    run(interrupt);
    expect(readdirSync(nested)).toEqual([]);
  }));
