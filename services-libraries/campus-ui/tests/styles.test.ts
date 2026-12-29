import { expect, test } from "bun:test";
import { resolve } from "node:path";

test("overlay styles compile independently without fetching other files", async () => {
  const sections = ["base", "atlas", "navigation", "play", "controls", "actions", "responsive"];
  const { outputs } = await Bun.build({
    entrypoints: sections.map((name) => resolve(import.meta.dir, "../src", name + ".css")),
    target: "browser",
  });
  expect(outputs).toHaveLength(sections.length);
  const css = new Map<string, string>();
  for (const out of outputs) {
    const text = await out.text();
    expect(text).not.toContain("@import");
    for (const url of text.matchAll(/url\(\s*["']?([^"')]+)/gi))
      expect(url[1]).toStartWith("data:image/");
    css.set(out.path.split("/").at(-1)!, text);
  }
  const base = css.get("base.css")!;
  for (const edge of ["left", "right", "top", "bottom"])
    expect(base).toContain("safe-area-inset-" + edge);
  expect(css.get("atlas.css")).toMatch(/#atlas,\s*#play\s*\{[^}]*pointer-events:\s*none/);
  expect(css.get("navigation.css")).toContain("#markers button");
  expect(css.get("play.css")).toContain("#radar");
  const controls = css.get("controls.css")!;
  expect(controls).toMatch(/#toast\s*\{[^}]*pointer-events:\s*none/);
  expect(controls).toMatch(/#stick\s*\{[^}]*pointer-events:\s*none/);
  expect(controls).toContain("dialog::backdrop");
  const actions = css.get("actions.css")!;
  expect(actions).toContain("#content .album");
  expect(actions).toMatch(/@media\s*\(hover:\s*hover\)/);
  expect(actions).toMatch(/@media\s*\(pointer:\s*coarse\),\s*\(max-width:\s*760px\)/);
  expect(actions).toMatch(/#play button\s*\{[^}]*touch-action:\s*none/);
  const responsive = css.get("responsive.css")!;
  expect(responsive).toMatch(/@media\s*\(max-width:\s*850px\)/);
  expect(responsive).toMatch(/@media\s*\(max-width:\s*620px\)/);
  expect(responsive).toMatch(/@media\s*\(max-width:\s*369px\)/);
  expect(responsive).toMatch(/@media\s*\(max-height:\s*510px\)/);
  expect(responsive).toMatch(/#mapTools\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*36px\)/);
  expect(responsive).toMatch(/#finder:has\(\s*\+\s*#mapTools\s*\+\s*#card:not\(\[hidden\]\)\)/);
  expect(responsive).toMatch(
    /@media\s*\(prefers-reduced-motion:\s*reduce\)[^}]*transition:\s*none\s*!important/,
  );
  for (const local of ["#task", "--journey-row", "#onlineDock", "#toast", "100svh", "#instruments"])
    expect(responsive).not.toContain(local);
  for (const part of css.values()) {
    expect(part).not.toContain("#content input");
    expect(part).not.toMatch(/#markers\s*\{/);
    expect(part).not.toContain("#recovery");
    expect(part).not.toContain("#cancelTask");
  }
});
