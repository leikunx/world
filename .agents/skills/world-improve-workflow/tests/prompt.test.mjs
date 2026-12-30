import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const skill = resolve(import.meta.dir, "..");
const root = resolve(skill, "../../..");
const read = file => readFileSync(resolve(root, file), "utf8");
const config = JSON.parse(read(".codex/hooks.json"));
const path = ".agents/skills/world-improve-workflow/SKILL.md";

test("仓库约定可直接引用允许隐式调用的流程改进技能", () => {
  const metadata = Bun.YAML.parse(read(".agents/skills/world-improve-workflow/agents/openai.yaml"));
  expect(metadata.interface.display_name).toBe("world-improve-workflow");
  expect(metadata.policy.allow_implicit_invocation).toBe(true);
  expect(read(path)).toContain("name: world-improve-workflow");
  expect(read("AGENTS.md")).toContain("](" + path + ")");
});

test("项目不在用户输入时注入提醒或复盘码", () => {
  expect(config.hooks.UserPromptSubmit).toBeUndefined();
});
