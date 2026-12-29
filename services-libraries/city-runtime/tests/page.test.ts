import { expect, test } from "bun:test";
import { resolve } from "node:path";

test("page styles leave the city interactive once the loading layer is hidden", async () => {
  const result = await Bun.build({
    entrypoints: [resolve(import.meta.dir, "../src/page.css")],
    target: "browser",
  });
  expect(result.outputs).toHaveLength(1);
  const css = await result.outputs[0]!.text();
  expect(css).not.toMatch(/@import|url\(/);
  expect(css).toContain("safe-area-inset-top");
  expect(css).toContain("safe-area-inset-bottom");
  expect(css).toMatch(/#city\s*\{[^}]*touch-action:\s*none/);
  expect(css).toMatch(/#waiting\s*\{[^}]*position:\s*fixed/);
  expect(css).toMatch(/#waiting\[hidden\]\s*\{[^}]*display:\s*none\s*!important/);
  expect(css).toMatch(/button\s*\{[^}]*touch-action:\s*manipulation/);
  expect(css).toMatch(/button\s*\{[^}]*min-width:\s*44px/);
  expect(css).toMatch(/button\s*\{[^}]*min-height:\s*44px/);
  for (const control of ["button", "a"]) {
    expect(css).toMatch(new RegExp(control + ":focus-visible[^{}]*\\{[^}]*outline:"));
  }
  expect(css).toMatch(/dialog\s*\{[^}]*overscroll-behavior:\s*contain/);
});
