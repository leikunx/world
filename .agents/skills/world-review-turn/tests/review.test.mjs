import { expect, test } from "bun:test";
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
const code = text => text?.match(/[a-f0-9]{24}/)?.[0];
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
      base, storage, send: (e, at = 100) => handle(e, base, at),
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

test("主代理在同轮追加输入后须用最新码，补做和重登记均不增加历史样本", () =>
  fixture(({ send, cli, checkPrivacy }) => {
    const first = code(send(start));
    expect(cli(finish(first)).recorded).toBe(true);
    const next = code(send({ ...start, prompt: "补充，不超过十张" }, 505));
    expect(next).not.toEqual(first);
    expect(cli(finish(first))).toBeUndefined();
    expect(cli(["show", next], 600).inputs).toBe(2);
    const result = cli(finish(next), 650);
    expect(result.data.elapsedMs).toBe(550);
    expect(result.previous.samples).toBe(0);
    expect(cli(finish(next), 680).duplicate).toBe(true);
    expect(send(stop, 700)).toEqual({});
    expect(cli(finish(next))).toBeUndefined();
    expect(cli(["history", "dataset"]).samples).toBe(1);
    expect(cli(["history", "docs"]).samples).toBe(0);
    checkPrivacy();
  }));

test("Stop 仅对已启动且漏登的回复补做一次，自动续轮不伪造新需求", () =>
  fixture(({ send, cli }) => {
    expect(send(stop)).toEqual({});
    const ticket = code(send(start));
    const first = send(stop);
    expect(first.decision).toBe("block");
    expect(first.reason).toContain(ticket);
    expect(first.reason).not.toContain(secret);
    expect(send({ ...start, prompt: first.reason })).toBeUndefined();
    expect(send({ ...start, prompt: first.reason, turn_id: "automatic" })).toBeUndefined();
    expect(send({ ...stop, turn_id: "automatic" })).toEqual({});
    expect(cli(finish(ticket)).data.inputs).toBe(1);
    expect(send({ ...stop, stop_hook_active: true })).toEqual({});
    expect(send(stop)).toEqual({});
    send(start);
    expect(send(stop).decision).toBe("block");
    expect(send(stop)).toEqual({});
    expect(send(stop)).toEqual({});
  }));

test("中断、只读、子代理、未确认结束和其他续轮放行，不保存讨论", () =>
  fixture(({ storage, send }) => {
    for (const properties of [{ permission_mode: "plan" }, { sandbox_mode: "read-only" },
      { prompt: "只读看看" }, { prompt: "$plugin-shared:talk-first" }, { prompt: "先不要改任何代码" },
      { prompt: "Read only" }, { agent_type: "worker" }, { agent_id: "child" },
      { turn_id: null }, { session_id: "" }, { prompt: null }]) {
      expect(send({ ...start, ...properties })).toBeUndefined();
      expect(send(stop)).toEqual({});
    }
    expect(existsSync(storage)).toBe(false);
    for (const event of [{ ...stop, hook_event_name: "Interrupt" }, { ...start, prompt: "先只讨论" },
      { ...stop, permission_mode: "plan" }, { ...stop, last_assistant_message: null },
      { ...stop, stop_hook_active: true }, { ...stop, stop_hook_active: undefined }]) {
      send(start);
      expect(send(event)?.decision).toBeUndefined();
      expect(send(stop)).toEqual({});
    }
  }));

test("嵌套和并行工具的时长取并集，重复执行单列，原始输入输出不落盘", () =>
  fixture(({ send, cli, checkPrivacy }) => {
    const ticket = code(send(start));
    send(tool("first"), 110);
    send(tool("second"), 125);
    send({ ...post("first"), tool_response: { exit_code: 1, stderr: secret } }, 210);
    send(post("second"), 230);
    send(tool("other", "cat " + secret), 300);
    send(post("other"), 330);
    send({ ...tool("child"), agent_id: "1" }, 335);
    send({ ...tool("wait"), tool_name: "wait_agent" }, 360);
    send(post("wait"), 410);
    checkPrivacy();
    const result = cli(finish(ticket));
    expect(result.data).toMatchObject({ inputs: 1, elapsedMs: 400, calls: 4,
      counts: { test: 2, read: 1, wait: 1 }, cumulativeMs: { test: 205, read: 30, wait: 50 },
      observedToolMs: 200, repeats: 1, repeatedTests: 1, observedErrors: 1, incomplete: false });
    expect(send(stop)).toEqual({});
    const stats = cli(["history", "dataset"]);
    expect(stats.medianObservedToolMs).toBe(200);
    expect(stats.medianElapsedMs).toBe(400);
    expect(JSON.stringify(stats)).not.toContain(ticket);
    checkPrivacy();
  }));

test("并发会话与更新代号隔离，无配对的工具不把时长计为零或浪费", () =>
  fixture(({ send, cli }) => {
    const a = code(send(start));
    const b = code(send({ ...start, session_id: "B" }));
    expect(a).not.toBe(b);
    send(post("lost"), 101);
    expect(cli(["show", a]).incomplete).toBe(true);
    expect(cli(["show", b]).incomplete).toBe(false);
    expect(cli(finish(b), 600).data.observedToolMs).toBeNull();
    expect(send({ ...stop, session_id: "B" })).toEqual({});
    expect(send(stop).decision).toBe("block");
    const result = cli(finish(a), 700);
    expect(result.previous.samples).toBe(1);
    expect(result.data.observedToolMs).toBeNull();
    expect(cli(["history", "dataset"]).medianElapsedMs).toBe(550);
  }));

test("不录入自由文本、错误代号或未完成记录", () =>
  fixture(({ send, cli, checkPrivacy }) => {
    const ticket = code(send(start));
    const args = finish(ticket);
    for (let i = 1; i < args.length; i++) expect(() => cli(args.with(i, secret))).toThrow();
    expect(() => cli(args.slice(0, -1))).toThrow();
    expect(() => cli(args.with(5, "unknown,overlap"))).toThrow();
    expect(cli(["history", "dataset"]).samples).toBe(0);
    checkPrivacy();
  }));

test("仓库根和服务子目录用同一份配置，异常输入、坏库和符号链接不阻塞回复", () =>
  fixture(({ base, storage }) => {
    const folder = ".agents/skills/world-review-turn";
    cpSync(join(root, folder, "scripts"), join(base, folder, "scripts"), { recursive: true });
    const settings = JSON.parse(readFileSync(join(root, ".codex/hooks.json"), "utf8"));
    const nested = join(base, "services", "school");
    mkdirSync(nested, { recursive: true });
    expect(Bun.spawnSync(["git","init","-q"], { cwd: base }).exitCode).toBe(0);
    function run(e, cwd = nested, broken = false, source = e.hook_event_name) {
      const hooks = settings.hooks[source].flatMap(group => group.hooks)
        .filter(h => h.command.includes("world-review-turn"));
      expect(hooks).toHaveLength(1);
      const result = Bun.spawnSync(["/bin/sh", "-c", hooks[0].command], {
        cwd, stdin: Buffer.from(broken ? "{" : JSON.stringify(e)), timeout: hooks[0].timeout * 1000,
      });
      expect(result.exitCode).toBe(0);
      expect(result.stderr.toString()).toBe("");
      expect(result.stdout.toString()).not.toContain(secret);
      return result.stdout.toString().trim();
    }
    expect(run(start, nested, true)).toBe("");
    const ticket = code(run(start));
    expect(ticket).toHaveLength(24);
    // An already-open client may still execute the old tool registrations.
    // They pointed at the same review command as the prompt hook.
    expect(run(tool("foo"), nested, false, "UserPromptSubmit")).toBe("");
    expect(run(post("foo"), base, false, "UserPromptSubmit")).toBe("");
    const check = Bun.spawnSync(["bun", "--no-env-file", folder + "/scripts/review.mjs", ...finish(ticket)], { cwd: base });
    expect(JSON.parse(check.stdout.toString()).data).toMatchObject({
      inputs: 1, calls: 0, observedToolMs: null,
    });
    expect(JSON.parse(run(stop))).toEqual({});
    run(start, base);
    run({ ...stop, hook_event_name: "Interrupt" }, nested);
    expect(JSON.parse(run(stop))).toEqual({});
    writeFileSync(join(storage, "metrics.sqlite"), "broken");
    expect(JSON.parse(run(stop))).toEqual({});
    rmSync(storage, { recursive: true });
    symlinkSync(nested, storage);
    expect(run(start)).toBe("");
    expect(JSON.parse(run(stop))).toEqual({});
    expect(readdirSync(nested)).toEqual([]);
  }));

// A busy host can take almost eight seconds to start a command. Codex
// caps Interrupt at three seconds so a cancelled turn ends promptly.
// https://learn.chatgpt.com/docs/hooks#interrupt
test("项目钩子给繁忙主机留出启动时间，且不超过 Codex 的中断时限", () => {
  const settings = JSON.parse(readFileSync(join(root, ".codex/hooks.json"), "utf8"));
  for (const event of ["UserPromptSubmit", "Interrupt", "Stop"]) {
    const commands = settings.hooks[event].flatMap(group => group.hooks);
    expect(commands.length).toBeGreaterThan(0);
    for (const { timeout } of commands) {
      expect(timeout).toBe(event === "Interrupt" ? 3 : 10);
    }
  }
});

test("项目不再为每次工具调用启动前后两个复盘进程", () => {
  const { hooks } = JSON.parse(readFileSync(join(root, ".codex/hooks.json"), "utf8"));
  expect(hooks.PreToolUse).toBeUndefined();
  expect(hooks.PostToolUse).toBeUndefined();
});
