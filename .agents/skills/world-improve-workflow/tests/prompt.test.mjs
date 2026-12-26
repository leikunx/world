import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const skill = resolve(import.meta.dir, "..");
const root = resolve(skill, "../../..");
const read = file => readFileSync(resolve(root, file), "utf8");
const config = JSON.parse(read(".codex/hooks.json"));
const [hook] = config.hooks.UserPromptSubmit.flatMap(group => group.hooks)
  .filter(item => item.command?.includes("world-improve-workflow"));

function submit(input, cwd = root) {
  const shell = process.platform === "win32" ? ["cmd.exe", "/d", "/c"] : ["/bin/sh", "-c"];
  const result = Bun.spawnSync([...shell, hook.command], {
    cwd, stdin: Buffer.from(typeof input === "string" ? input : JSON.stringify(input)),
    stdout: "pipe", stderr: "pipe", timeout: hook.timeout * 1000,
  });
  expect(result.exitCode).toBe(0);
  expect(result.stderr.toString()).toBe("");
  return result.stdout.toString().trim();
}

const event = { hook_event_name: "UserPromptSubmit", turn_id: "same-turn" };
const path = ".agents/skills/world-improve-workflow/SKILL.md";

test("项目钩子与仓库约定引用同一项可隐式调用的技能", () => {
  const metadata = Bun.YAML.parse(read(".agents/skills/world-improve-workflow/agents/openai.yaml"));
  expect(metadata.interface.display_name).toBe("world-improve-workflow");
  expect(metadata.policy.allow_implicit_invocation).toBe(true);
  expect(read(path)).toContain("name: world-improve-workflow");
  expect(read("AGENTS.md")).toContain("](" + path + ")");
  expect(config.hooks.UserPromptSubmit.flatMap(group => group.hooks)
    .filter(item => item.command?.includes("world-improve-workflow"))).toHaveLength(1);
  expect(hook.type).toBe("command");
  expect(hook.async).not.toBe(true);
});

test("同一轮追加输入和子目录输入各收到一次固定提醒，不回显用户内容", () => {
  const reminder = submit({ ...event, prompt: "以后整理完数据都要刷新报告。" });
  expect(reminder).toContain(path);
  expect(reminder.split("\n")).toHaveLength(1);
  for (const prompt of ["只讨论\n请先解释原因", "仅本次的私有参数", "", "追加内容".repeat(10000)]) {
    expect(submit({ ...event, prompt }, skill)).toBe(reminder);
  }
});

test("子代理、其他事件和无效输入不会产生提醒或阻断", () => {
  for (const input of [
    { ...event, agent_id: "worker", prompt: "核对图像" },
    { ...event, agent_type: "reviewer", prompt: "检查代码" },
    { hook_event_name: "Stop" }, {}, "null", "{",
  ]) {
    expect(submit(input)).toBe("");
  }
});
