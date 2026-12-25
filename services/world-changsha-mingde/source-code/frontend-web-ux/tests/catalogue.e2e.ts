import { expect, test } from "@playwright/test";

const reader = new URL("../../../not-code/校园图志.html", import.meta.url);

for (const width of [390, 1280]) {
  test(
    "the offline catalogue keeps walks, studies and elevations in the chosen period at " + width,
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.setViewportSize({ width, height: 820 });
      await page.goto(reader.href + "#019-2");
      const edition = page.getByLabel("游戏版本");
      const sandbox = page.locator("#destinations a").first();
      const walk = page.locator("#destinations .enter");
      const links = page.locator("#route .launch a");
      const studies = page.locator("#studies a");
      const board = page.locator("#board img").first();
      await expect(edition).toHaveValue("plan");
      await expect(sandbox).toHaveAttribute("href", /place=019&elevation=back&edition=plan$/);
      await expect(links.first()).toHaveAttribute("href", /view=first&edition=plan$/);
      await expect(links.nth(1)).toHaveAttribute("href", /view=first&reverse=1&edition=plan$/);
      const image = await board.getAttribute("src");
      await expect(studies.filter({ hasText: "2012 校庆镜头" })).toHaveAttribute(
        "href",
        /study=bars&spot=film&edition=2012$/,
      );
      await expect(studies.first()).toHaveAttribute("href", /\?study=track$/);
      await edition.selectOption("2012");
      await expect(sandbox).toHaveText(/西直道树带/);
      await expect(sandbox).toHaveAttribute("href", /mode=sandbox&place=019&edition=2012$/);
      await expect(walk).toHaveAttribute("href", /place=019&view=first&edition=2012$/);
      await expect(links.first()).toHaveAttribute("href", /view=first&edition=2012$/);
      await expect(studies.last()).toHaveAttribute("href", /study=bars&edition=2012$/);
      await expect(board).toHaveAttribute("src", image!);
      await board.evaluate((element: HTMLImageElement) => element.decode());
      await edition.selectOption("memory");
      await expect(sandbox).toHaveAttribute("href", /elevation=back&edition=memory$/);
      await page.goto(reader.href + "#047-1");
      await expect(studies.last()).toHaveAttribute("href", /study=bars&edition=memory$/);
      await edition.selectOption("");
      await expect(walk).toHaveAttribute("href", /place=047&view=first$/);
      await page.goto(reader.href + "#034-1");
      await edition.selectOption("2012");
      await expect(studies).toHaveCount(2);
      await expect(studies.first()).toHaveAttribute("href", /\?study=shuren$/);
      await expect(studies.last()).toHaveAttribute("href", /\?study=shuren&spot=west-gallery$/);
      await expect(page.locator("#period")).toContainText("西直道");
      await edition.selectOption("plan");
      await expect(studies.last()).toHaveAttribute(
        "href",
        /\?study=shuren&spot=west-gallery&edition=plan$/,
      );
      await edition.selectOption("2012");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      for (const [id, angle] of [
        ["007", ""],
        ["009", "&spot=bridge"],
        ["010", "&spot=pavilion"],
      ] as const) {
        await page.goto(reader.href + "#" + id + "-1");
        await expect(studies).toHaveText("校庆影像对照 ↗");
        expect((await studies.getAttribute("href"))?.endsWith("?study=lake" + angle)).toBe(true);
      }
      expect(errors).toEqual([]);
    },
  );
}
