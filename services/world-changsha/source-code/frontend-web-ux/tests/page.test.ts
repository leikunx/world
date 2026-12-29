import { expect, test } from "bun:test";
import { resolve } from "node:path";

test("the street canvas, river controls and guide share one self-contained stylesheet", async () => {
  const result = await Bun.build({
    entrypoints: [resolve(import.meta.dir, "../src/style.css")],
    target: "browser",
  });
  expect(result.outputs).toHaveLength(1);
  const css = await result.outputs[0]!.text();
  expect(css).not.toContain("@import");
  expect(css).toMatch(/#city\s*\{[^}]*touch-action:\s*none/);
  expect(css).toMatch(
    /button\[aria-pressed=["']?true["']?\]\s*\{[^}]*background:\s*var\(--river\)/,
  );
  expect(css).toMatch(/--river:\s*#a33e25/);
  expect(css).toMatch(/#notice\s*\{[^}]*pointer-events:\s*none/);
  expect(css).toContain("dialog::backdrop");
  expect(css).not.toContain("#commute");
});
