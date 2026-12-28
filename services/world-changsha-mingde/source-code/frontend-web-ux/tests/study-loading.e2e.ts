import { expect, test } from "@playwright/test";

const views: [string, string[], string[]][] = [
  [
    "shuren&ground=8",
    ["architecture"],
    ["sports", "lake", "streets", "shuren-cast", "gallery-cast"],
  ],
  ["shuren", ["architecture"], ["sports", "lake", "streets", "shuren-cast", "gallery-cast"]],
  ["shuren&edition=memory", ["architecture", "gallery-cast"], ["sports", "lake", "streets"]],
  ["shuren&edition=2012", ["architecture", "gallery-cast"], ["sports", "lake", "streets"]],
  ["shuren&edition=plan", ["architecture"], ["sports", "lake", "streets", "shuren-cast"]],
  ["track", ["architecture", "sports", "lakeside"], ["shuren-cast"]],
  ["track&spot=corner", ["architecture", "sports"], ["lake", "shuren-cast"]],
  ["bars&edition=2012&spot=film", ["architecture", "sports"], ["lake", "shuren-cast"]],
  ["lake&spot=pavilion", ["architecture", "lakeside"], ["sports", "streets", "shuren-cast"]],
  ["grove", ["architecture", "lakeside"], ["sports", "shuren-cast"]],
  ["grove&spot=pond-top", ["architecture", "lakeside"], ["sports", "shuren-cast"]],
  ["grove&spot=east-wall", ["architecture"], ["lake", "sports", "shuren-cast"]],
];
for (const [study, expected, unrelated] of views) {
  test(
    "study downloads just the visible models, with no player preload · " + study,
    async ({ page }) => {
      const assets: string[] = [];
      page.on("request", (req) => {
        const path = new URL(req.url()).pathname;
        if (path.startsWith("/assets/")) assets.push(path.slice(8));
      });
      await page.goto("/?study=" + study + "&prefetch=0");
      await expect(page.locator("#boot")).toHaveCount(0, { timeout: 25000 });
      await expect(page.locator("#world")).toHaveAttribute("data-study", study.split("&")[0]!);
      if (study.startsWith("shuren")) {
        const angles = page.getByRole("navigation", { name: "选择视角" });
        await expect(angles.locator("a[aria-current]")).toHaveText("四箴堂北门");
        const mode = page.getByRole("navigation", { name: "场景版本" }).locator("a[aria-current]");
        await expect(mode).toHaveAttribute("href", "/?study=" + study);
        await expect(page.locator(".walk-in")).toHaveAttribute(
          "href",
          new RegExp((study.split("&")[1] ?? "view=first") + "$"),
        );
      }
      const binaries = assets.filter((n) => /\.(glb|bin)$/.test(n));
      const kinds = binaries.map((n) => n.replace(/-(?:[0-9]+-)?[\w-]{8}\.(bin|glb)$/, ""));
      expect([...new Set(kinds)].sort()).toEqual([...expected].sort());
      expect(new Set(binaries).size).toBe(binaries.length);
      const unrelatedFiles = [
        "scene",
        "game",
        "load-actor",
        "player",
        "load-changfeng",
        "walkers",
        "hud",
        "inscription-reader",
        ...unrelated,
      ];
      expect(assets.filter((n) => unrelatedFiles.some((name) => n.startsWith(name + "-")))).toEqual(
        [],
      );
      expect(
        await page.evaluate(
          () =>
            (window as Window & { mingdeOpening?: Map<string, unknown> }).mingdeOpening?.size ?? 0,
        ),
      ).toBe(0);
      await expect(page.getByRole("button", { name: "放大细看" })).toBeVisible();
    },
  );
}
