import { expect, test } from "bun:test";
import { resolve } from "node:path";

test("district and commute controls retain their jade theme and narrow layout", async () => {
  const result = await Bun.build({
    entrypoints: [resolve(import.meta.dir, "../src/style.css")],
    target: "browser",
  });
  expect(result.outputs).toHaveLength(1);
  const css = await result.outputs[0]!.text();
  expect(css).not.toContain("@import");
  expect(css).toMatch(/#city\s*\{[^}]*touch-action:\s*none/);
  expect(css).toMatch(/button\[aria-pressed=["']?true["']?\]\s*\{[^}]*background:\s*var\(--jade\)/);
  expect(css).toMatch(/--jade:\s*#174a42/);
  expect(css).toMatch(/#notice\s*\{[^}]*pointer-events:\s*none/);
  expect(css).toMatch(/@media\s*\(max-width:\s*463px\)\s*\{\s*#areas,\s*#commute\s*\{/);
  expect(css).toMatch(/#commute\s*\{[^}]*left:\s*calc\(var\(--start\)\s+\+\s+104px\)/);
});
