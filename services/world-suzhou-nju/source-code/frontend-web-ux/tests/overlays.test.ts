import { expect, test } from "bun:test";
import { resolve } from "node:path";

test("the recovery panel shares the opening layer and map labels accept orbit gestures", async () => {
  const { outputs } = await Bun.build({
    entrypoints: [resolve(import.meta.dir, "../style.css")],
    target: "browser",
  });
  expect(outputs).toHaveLength(1);
  const css = await outputs[0]!.text();
  expect(css).not.toContain("@import");
  expect(css).toMatch(/#opening,\s*#recovery\s*\{[^}]*position:\s*fixed/);
  expect(css).toMatch(/#markers\s*\{[^}]*touch-action:\s*none/);
  expect(css).toMatch(/#markers\s*\{[^}]*pointer-events:\s*auto/);
  expect(css).toMatch(/#markers button,\s*#north\s*\{[^}]*will-change:\s*transform/);
  expect(css).toMatch(/#play #bearing i,\s*#heading\s*\{[^}]*will-change:\s*transform/);
  expect(css).toMatch(/#content input\s*\{[^}]*font-size:\s*16px/);
  expect(css).toMatch(/#atlas,\s*#play\s*\{[^}]*pointer-events:\s*none/);
  expect(css).toContain("100svh");
  expect(css).toMatch(/#pad\s*\{[^}]*touch-action:\s*none/);
  expect(css).toMatch(/#stick\s*\{[^}]*pointer-events:\s*none/);
  expect(css).toMatch(/#content \.list\s*\{[^}]*overflow:\s*auto/);
  expect(css).toMatch(/#play #cancelTask\s*\{[^}]*min-height:\s*32px/);
  expect(css).toMatch(/#task\s*\{[^}]*max-width:\s*33vw/);
  expect(css).toMatch(/100dvh\s*-\s*100svh/);
  expect(css).not.toContain("--journey-row");
});
