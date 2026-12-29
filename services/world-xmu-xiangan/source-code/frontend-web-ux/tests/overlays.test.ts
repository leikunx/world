import { expect, test } from "bun:test";
import { resolve } from "node:path";

test("the map leaves its gesture surface exposed and keeps the route cancel button usable", async () => {
  const { outputs } = await Bun.build({
    entrypoints: [resolve(import.meta.dir, "../style.css")],
    target: "browser",
  });
  expect(outputs).toHaveLength(1);
  const css = await outputs[0]!.text();
  expect(css).not.toContain("@import");
  expect(css).toMatch(/#opening\s*\{[^}]*display:\s*grid/);
  expect(css).toMatch(/#markers\s*\{[^}]*pointer-events:\s*none/);
  expect(css).toMatch(/\bbutton,\s*select,[^{}]*footer\s*\{[^}]*pointer-events:\s*auto/);
  expect(css).toMatch(/#play #cancelTask\s*\{[^}]*flex-shrink:\s*0/);
  expect(css).toMatch(/#play #cancelTask\s*\{[^}]*min-height:\s*32px/);
  expect(css).toMatch(/#atlas,\s*#play\s*\{[^}]*pointer-events:\s*none/);
  expect(css).toContain("--journey-row");
  expect(css).toMatch(/#toast\s*\{[^}]*pointer-events:\s*none/);
  expect(css).toMatch(/#pad button\[data-key\]\s*\{[^}]*touch-action:\s*none/);
  expect(css).toMatch(/#content input\s*\{[^}]*user-select:\s*text/);
  expect(css).not.toMatch(/#content input\s*\{[^}]*font-size:/);
  expect(css).toMatch(/#play #onlineDock\s*\{[^}]*top:\s*calc\(var\(--journey-row\)\s*\+\s*1px\)/);
  expect(css).toMatch(/#task\s*\{[^}]*max-width:[^}]*150px/);
  expect(css).not.toContain("100svh");
});
