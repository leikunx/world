import { expect, test, type Page, type Locator } from "@playwright/test";

const world = (page: Page) => page.locator("#world");
async function ready(page: Page) {
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 25000 });
  await expect(world(page)).toBeVisible();
}
async function walkTo(page: Page, key: string, axis: 0 | 1, point: number, sign: 1 | -1) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ axis, point, sign }) => {
        const position = document
          .querySelector<HTMLElement>("#world")!
          .dataset.position!.split(",");
        return (Number(position[axis]) - point) * sign >= 0;
      },
      { axis, point, sign },
      { timeout: 12000 },
    );
  } finally {
    await page.keyboard.up(key);
  }
}
for (const phone of [false, true]) {
  test.describe(phone ? "touch study" : "desktop study", () => {
    test.use(
      phone
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1440, height: 940 } },
    );
    test("the aerial and early bend have distinct crown layers that follow magnification", async ({
      page,
    }) => {
      test.setTimeout(85000);
      const issues: string[] = [];
      page.on("pageerror", (e) => issues.push(e.message));
      const activate = (el: Locator) => (phone ? el.tap() : el.click());
      await page.goto("/?study=track");
      for (const [version, count, next] of [
        ["photo", 65, "早期南弯道"],
        ["memory", 17, "初版模型"],
      ] as const) {
        await ready(page);
        await expect(world(page)).toHaveAttribute("data-edition", version);
        await expect(world(page)).toHaveAttribute("data-study", "track");
        await expect(page.locator("figcaption p")).toContainText(
          version === "photo" ? "13 个树冠" : "2012",
        );
        const marks = page.locator(".crown-layer circle");
        await expect(marks).toHaveCount(0);
        await activate(page.getByRole("button", { name: "标出 " + count + " 个树冠" }));
        await expect(marks).toHaveCount(count);
        const size = async () =>
          page.locator(".crown-layer").evaluate((el) => {
            const a = el.getBoundingClientRect(),
              b = document.querySelector("#world")!.getBoundingClientRect();
            return {
              width: a.width,
              drift: Math.max(
                Math.abs(a.x - b.x),
                Math.abs(a.y - b.y),
                Math.abs(a.width - b.width),
                Math.abs(a.height - b.height),
              ),
            };
          });
        const before = await size();
        expect(before.drift).toBeLessThan(1);
        await activate(page.locator("#zoom"));
        await expect(page.locator("#zoom")).toHaveAttribute("aria-pressed", "true");
        const after = await size();
        expect(after.drift).toBeLessThan(1);
        expect(after.width).toBeGreaterThan(before.width * 2);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await activate(page.locator("#crowns"));
        await expect(marks).toHaveCount(0);
        await activate(page.getByRole("link", { name: next }));
      }
      await ready(page);
      await expect(world(page)).toHaveAttribute("data-edition", "plan");
      await expect(page.locator("#crowns")).toHaveCount(0);
      await expect(page.locator("figcaption p")).toContainText("没有对应的实拍年份");
      await activate(page.getByRole("link", { name: "航拍复原" }));
      await ready(page);
      await activate(page.locator(".walk-in"));
      await ready(page);
      await expect(world(page)).toHaveAttribute("data-place", "tree-beds");
      await expect(world(page)).toHaveAttribute("data-camera", "first");
      await walkTo(page, "w", 0, -146, -1);
      expect(issues).toEqual([]);
    });
  });
}
test("the historical bend and initial layout keep separate saves during sandbox and white-model visits", async ({
  page,
}) => {
  test.setTimeout(125000);
  const stored = (key: string) => page.evaluate((k) => localStorage.getItem(k), key);
  const kept = new Map<string, string>();
  for (const edition of ["", "2012", "memory", "plan"]) {
    const key = "world-changsha-mingde." + (edition ? edition + "." : "") + "walk.v1";
    const query = edition ? "&edition=" + edition : "";
    await page.goto("/?study=track" + query);
    await ready(page);
    await expect(page.locator(".walk-in")).toHaveAttribute(
      "href",
      "/?place=tree-beds&view=first" + query,
    );
    await page.locator(".walk-in").click();
    await ready(page);
    await expect(world(page)).toHaveAttribute("data-place", "tree-beds");
    await expect.poll(() => stored(key)).not.toBeNull();
    await expect(page.locator("#sandbox")).toHaveAttribute(
      "href",
      "/sky-view?mode=sandbox" + query,
    );
    await page.locator("#sandbox").click();
    await expect(world(page)).toHaveAttribute("data-model", "sandbox", { timeout: 15000 });
    const saved = await stored(key);
    await page.locator("#white").click();
    await expect(world(page)).toHaveAttribute("data-model", "white");
    expect(new URL(page.url()).searchParams.get("edition")).toBe(edition || null);
    await page.locator("#return").click();
    await ready(page);
    expect(new URL(page.url()).searchParams.get("edition")).toBe(edition || null);
    await expect(world(page)).toHaveAttribute("data-place", "tree-beds");
    expect(await stored(key)).toBe(saved);
    for (const [k, v] of kept) expect(await stored(k)).toBe(v);
    kept.set(key, saved!);
  }
});
for (const edition of ["", "&edition=2012", "&edition=memory"]) {
  test(
    "walk between the two sets of bars and return to the south apron " + (edition || "aerial"),
    async ({ page }) => {
      test.setTimeout(48000);
      await page.goto("/?study=bars" + edition);
      await ready(page);
      await expect(page.locator("figcaption p")).toContainText("校友记忆");
      await expect(page.locator("figcaption p")).toContainText("现状仍待核实");
      await page.locator(".walk-in").click();
      await ready(page);
      await expect(world(page)).toHaveAttribute("data-place", "bars");
      await expect(page.locator("#district")).toContainText("校友记忆 · 现状待核");
      await expect(world(page)).toHaveAttribute("data-camera", "first");
      await walkTo(page, "d", 0, -141.45, 1);
      // Releasing D can lag the observed turn on a busy machine. Walk back
      // into the gap if necessary, never bypass a post by skirting the mats.
      const east = async () =>
        Number((await world(page).getAttribute("data-position"))!.split(",")[0]);
      if ((await east()) > -140.9) await walkTo(page, "a", 0, -141.12, -1);
      const turn = await east();
      expect(turn).toBeGreaterThanOrEqual(-141.65);
      expect(turn).toBeLessThanOrEqual(-140.9);
      await walkTo(page, "w", 1, 20.45, -1);
      expect(await east()).toBeGreaterThan(-140);
      expect(await east()).toBeLessThan(-138.45);
      await walkTo(page, "s", 1, 29.55, 1);
      await expect(world(page)).toHaveAttribute("data-mode", "walk");
    },
  );
}
for (const [suffix, name, floor, stepCount, rise, base, approach] of [
  ["&ground=8", "eight front steps", 1.423, 8, 0.166, 0.095, -3.08],
  ["", "low entrance", 0.585, 3, 0.145, 0.15, -4.59],
] as const)
  test(
    "ascend the " + name + ", read the three panels and take the west corridor",
    async ({ page }) => {
      test.setTimeout(56000);
      await page.goto("/?study=shuren" + suffix);
      await ready(page);
      await expect(page.getByRole("link", { name: /长沙晚报 · 2018 年报道首图/ })).toHaveAttribute(
        "href",
        "https://www.icswb.com/h/100104/20180116/520526.html",
      );
      await expect(page.getByRole("link", { name: /2013 年校庆影像/ })).toHaveAttribute(
        "href",
        "https://v.youku.com/v_show/id_XNjk1NTMyMTI4.html",
      );
      await page.locator(".walk-in").click();
      await ready(page);
      await expect(world(page)).toHaveAttribute("data-place", "shuren");
      const foot = async () => Number(await world(page).getAttribute("data-foot-height"));
      await walkTo(page, "w", 1, approach, 1);
      const low = await foot();
      expect(low).toBeCloseTo(base, 3);
      await walkTo(page, "w", 1, 7.6, 1);
      expect(await foot()).toBeCloseTo(floor, 3);
      expect((await foot()) - low).toBeCloseTo(stepCount * rise, 2);
      await page.keyboard.press("f");
      await expect(page.getByText("上方或脚下有遮挡", { exact: false })).toBeVisible();
      await expect(world(page)).toHaveAttribute("data-flight-phase", "ground");
      const reading = page.getByRole("dialog", { name: "四箴堂木刻" });
      for (const [key, text] of [
        ["j", "蔡元培题跋"],
        ["ArrowRight", "龙璋"],
        ["ArrowRight", "胡元倓"],
      ] as const) {
        await page.keyboard.press(key);
        await expect(reading).toContainText(text);
      }
      await page.keyboard.press("Escape");
      await expect(reading).toHaveCount(0);
      await walkTo(page, "d", 0, 97.7, -1);
      expect(await foot()).toBeCloseTo(0.35, 3);
      await expect(world(page)).toHaveAttribute("data-mode", "walk");
    },
  );

test("the same west gallery viewpoint leads into all three versions at the correct floor", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/?study=shuren&prefetch=0");
  await ready(page);
  const angles = page.getByRole("navigation", { name: "选择视角" });
  const modes = page.getByRole("navigation", { name: "场景版本" });
  await angles.getByRole("link", { name: "展廊西望" }).click();
  for (const [version, floor, caption] of [
    ["plan", 0.35, "三级台阶"],
    ["ground8", 1.423, "七级台阶"],
    ["photo", 0.585, "短坡"],
  ] as const) {
    await ready(page);
    await modes
      .getByRole("link", {
        name: version === "plan" ? "初版模型" : version === "ground8" ? "旧地面对照" : "模拟展廊",
      })
      .click();
    await ready(page);
    await expect(world(page)).toHaveAttribute("data-edition", version);
    await expect(world(page)).toHaveAttribute("data-spot", "west-gallery");
    await expect(angles.locator("[aria-current]")).toBeInViewport();
    await expect(page.locator("figcaption p")).toContainText(caption);
    await page.locator(".walk-in").click();
    await ready(page);
    await expect(world(page)).toHaveAttribute("data-camera", "first");
    expect(
      (await world(page).getAttribute("data-position"))!.split(",").map(Number).slice(0, 2),
    ).toEqual([110, 7.6]);
    expect(Number(await world(page).getAttribute("data-foot-height"))).toBeCloseTo(floor, 3);
    await page.goBack();
  }
});

for (const [scene, label, spot, position] of [
  ["shuren", "高窗", "window", "110,5.8"],
  ["lake", "铜浮雕", "reliefs", "75.4,-103.12"],
  ["lake", "北栏题字", "north-rail", "127.2917,-101.3"],
  ["lake", "亭内看桥", "inside", "108.45,-109.8"],
  ["grove", "太白桥北望", "bridge-north", "133,-101.6"],
  ["grove", "北池东岸", "east-bank", "145.9,-124"],
  ["grove", "北池俯瞰", "pond-top", "145.9,-124"],
  ["grove", "书香路树影", "east-wall", "164,1"],
  ["bars", "双杠近景", "parallel", "-138,22"],
  ["track", "篮球场边", "east", "-49,-11"],
  ["track", "新联路", "west", "-175,-65"],
  ["track", "西侧俯瞰", "strip", "-154.46974,-66.16376"],
] as const) {
  test(
    "the gallery takes the visitor to " + label + " without overriding the next walk",
    async ({ page }) => {
      test.setTimeout(52000);
      const early = spot === "strip";
      await page.goto("/?study=" + scene + (early ? "&edition=2012" : ""));
      await ready(page);
      const nav = page.getByRole("navigation", { name: "选择视角" });
      await nav.getByRole("link", { name: label }).click();
      await ready(page);
      await expect(world(page)).toHaveAttribute("data-spot", spot);
      await expect(nav.locator("a[aria-current]")).toHaveText(label);
      await expect(nav.locator("a[aria-current]")).toBeInViewport();
      await page.locator(".walk-in").click();
      await ready(page);
      await expect(world(page)).toHaveAttribute("data-camera", "first");
      const pos = (await world(page).getAttribute("data-position"))!.split(",").map(Number);
      for (const [i, v] of position.split(",").entries()) expect(pos[i]!).toBeCloseTo(Number(v), 2);
      if (scene === "grove")
        await expect(world(page)).toHaveAttribute(
          "data-district",
          spot === "bridge-north" || spot === "east-wall" ? "ready" : "off",
        );
      if (early) await expect(page.locator("#district")).toContainText("2012");
      await page.keyboard.down("w");
      try {
        await expect.poll(() => new URL(page.url()).searchParams.has("spot")).toBe(false);
      } finally {
        await page.keyboard.up("w");
      }
      expect(new URL(page.url()).searchParams.get("edition")).toBe(early ? "2012" : null);
    },
  );
}

for (const edition of ["", "&edition=2012", "&edition=memory"]) {
  test(
    "pick a canopy from the aerial and walk up to its trunk " + (edition || "current"),
    async ({ page }) => {
      test.setTimeout(65000);
      const early = Boolean(edition);
      await page.goto("/?study=track" + edition);
      await ready(page);
      const select = page.getByRole("combobox", { name: "选择树冠" });
      await page.locator("#crowns").click();
      await expect(select.locator("option")).toHaveCount(1 + (early ? 17 : 65));
      const first = early ? "tree-bend2" : "tree-SW3";
      await page.locator('[data-tree="' + first + '"]').click();
      await expect(select).toHaveValue(first);
      await expect(page.locator(".walk-in")).toHaveAttribute(
        "href",
        new RegExp("spot=" + first + "$"),
      );
      const last = early ? "tree-verge6" : "tree-W1";
      await select.selectOption(last);
      await expect(page.locator(".picked")).toHaveAttribute("data-tree", last);
      await page.locator("#crowns").click();
      await expect(page.locator(".walk-in")).not.toHaveAttribute("href", /spot=/);
      await page.locator("#crowns").click();
      await select.selectOption(last);
      await page.getByRole("link", { name: "走到树前" }).click();
      await ready(page);
      await expect(world(page)).toHaveAttribute("data-camera", "first");
      const [x, z] = (await world(page).getAttribute("data-position"))!.split(",").map(Number);
      expect(x).toBeCloseTo(early ? -103.68 : -169.39, 2);
      expect(z).toBeCloseTo(early ? 46.66 : -137.05, 2);
      expect(new URL(page.url()).searchParams.get("edition")).toBe(
        edition ? edition.split("=")[1]! : null,
      );
      await walkTo(page, "w", 1, early ? 47 : -137.58, early ? 1 : -1);
    },
  );
}

test("a shared tree opens at the correct crown, stays in the zoomed window and clears on hide", async ({
  page,
}) => {
  test.setTimeout(95000);
  await page.setViewportSize({ width: 375, height: 730 });
  await page.goto("/?study=track&tree=W1");
  await ready(page);
  const picker = page.getByRole("combobox", { name: "选择树冠" });
  const ring = page.locator(".crown-layer .picked");
  await expect(picker).toHaveValue("tree-W1");
  await page.locator("#zoom").click();
  const visible = () =>
    ring.evaluate((r) => {
      const c = r.getBoundingClientRect();
      const frame = r.closest(".photo-field")!.getBoundingClientRect();
      return (
        c.left >= frame.left - 1 &&
        c.right <= frame.right + 1 &&
        c.top >= frame.top - 1 &&
        c.bottom <= frame.bottom + 1
      );
    });
  await expect.poll(visible).toBe(true);
  for (const id of ["SX4", "E13", "NW7", "W1"]) {
    await picker.selectOption("tree-" + id);
    await expect.poll(visible).toBe(true);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(visible).toBe(true);
  await page.setViewportSize({ width: 375, height: 730 });
  await expect.poll(visible).toBe(true);
  await picker.selectOption("tree-SW3");
  await expect.poll(visible).toBe(true);
  expect(new URL(page.url()).searchParams.get("tree")).toBe("SW3");
  await page.reload();
  await ready(page);
  await expect(picker).toHaveValue("tree-SW3");
  await expect(page.locator(".walk-in")).toHaveJSProperty(
    "href",
    new URL("/?place=tree-beds&view=first&spot=tree-SW3", page.url()).href,
  );
  await page.locator("#crowns").click();
  expect(new URL(page.url()).searchParams.has("tree")).toBe(false);
  await page.goto("/?study=track&edition=2012&tree=SW3");
  await ready(page);
  await expect(ring).toHaveCount(0);
  await expect(page.locator(".walk-in")).not.toHaveAttribute("href", /spot=/);
  await page.goto("/?study=track&edition=2012&tree=bend3");
  await ready(page);
  await expect(picker).toHaveValue("tree-bend3");
  await expect(page.locator(".walk-in")).toHaveAttribute("href", /edition=2012&spot=tree-bend3/);
});

test("a cold portico study loads the exhibits behind the three steps", async ({ page }) => {
  const resources: string[] = [];
  page.on("response", (r) => {
    if (r.ok()) resources.push(new URL(r.url()).pathname);
  });
  await page.goto("/?study=shuren&spot=portico&prefetch=0");
  await ready(page);
  await expect(world(page)).toHaveAttribute("data-spot", "portico");
  expect(resources.some((path) => /\/sizhen-[\w-]+\.js$/.test(path))).toBe(true);
  expect(
    resources.some((path) => /\/(gym-equipment|library-room|school-interior)-/.test(path)),
  ).toBe(false);
});

test("the chosen edition survives the map, shortcuts, pause panel and standalone model", async ({
  page,
}) => {
  test.setTimeout(55000);
  await page.goto("/?place=gate&edition=2012&prefetch=0");
  await ready(page);
  await expect(page.locator(".aerial a")).toHaveAttribute("href", "/white.html?edition=2012");
  await page.locator("#map").click();
  const modal = page.locator("#dialog");
  await expect(modal.locator('a[href^="/?route=R20"]')).toHaveAttribute(
    "href",
    "/?route=R20&edition=2012",
  );
  await modal.locator('.stations button[data-id="lake"]').click();
  await expect(modal.locator('a[href^="/?place=chuci"]')).toHaveAttribute(
    "href",
    "/?place=chuci&edition=2012",
  );
  await expect(modal.locator('a[href^="/sky-view?mode=sandbox&view=district"]')).toHaveAttribute(
    "href",
    "/sky-view?mode=sandbox&view=district&edition=2012",
  );
  await expect(modal.locator("a[download]")).toHaveAttribute("href", "/map-data.json");
  await page.keyboard.press("Escape");
  await page.locator("#pause").click();
  await expect(modal.locator('a[href^="/sky-view?mode=whitebox"]')).toHaveAttribute(
    "href",
    "/sky-view?mode=whitebox&edition=2012",
  );
  await page.locator("#pause-map").click();
  await modal.locator('a[href^="/white.html"]').click();
  await expect(page.getByRole("link", { name: /进入漫游/ })).toHaveAttribute(
    "href",
    "/?place=gate&edition=2012",
  );
  await page.getByRole("link", { name: /进入漫游/ }).click();
  await ready(page);
  expect(new URL(page.url()).searchParams.get("edition")).toBe("2012");
});

test("enter the north pond from campus comparisons, switch versions and return to dry ground", async ({
  page,
}) => {
  test.setTimeout(65000);
  await page.setViewportSize({ width: 320, height: 660 });
  await page.goto("/?place=lake&view=first&edition=plan&prefetch=0");
  await ready(page);
  await page.locator("#map").click();
  await page.locator("#buildings").click();
  await page.getByRole("link", { name: "北池与书香路林带" }).click();
  await ready(page);
  await expect(world(page)).toHaveAttribute("data-edition", "plan");
  await page.getByRole("link", { name: "北池俯瞰" }).click();
  await ready(page);
  await page.getByRole("link", { name: "航拍复原" }).click();
  await ready(page);
  await expect(world(page)).toHaveAttribute("data-spot", "pond-top");
  await expect(page.locator("figcaption p")).toContainText("东岸");
  await expect(page.getByRole("link", { name: "林带", exact: true })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("link", { name: "走到地面" }).click();
  await ready(page);
  await expect(world(page)).toHaveAttribute("data-mode", "walk");
  await expect(world(page)).toHaveAttribute("data-position", "145.90,-124.00,0.00");
  await walkTo(page, "d", 1, -125, -1);
});

for (const width of [320, 390, 1280]) {
  test(
    "lake study keeps the selected angle and enters the bridge at " + width,
    async ({ page }) => {
      test.setTimeout(65000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.setViewportSize({ width, height: 780 });
      await page.goto("/?study=lake&spot=tablet&prefetch=0");
      await ready(page);
      const current = page.locator(".angles [aria-current]");
      await expect(current).toHaveText("院士摇篮");
      await expect(page.locator(".angles a")).toHaveCount(11);
      await expect(page.locator("figcaption p")).toContainText("小字仅作示意");
      await expect(page.locator(".photograph")).toHaveAttribute(
        "href",
        /v.youku.com.+XNjk1NTMyMTI4/,
      );
      await page.getByRole("link", { name: "南栏坐狮" }).click();
      await ready(page);
      await expect(current).toBeInViewport();
      await expect(page.locator("figcaption p")).toContainText("栏板题字");
      for (const mode of ["初版模型", "校庆复原"]) {
        await page.getByRole("link", { name: mode }).click();
        await ready(page);
        await expect(current).toHaveText("南栏坐狮");
        await expect(current).toBeInViewport();
        await expect(world(page)).toHaveAttribute(
          "data-edition",
          mode === "校庆复原" ? "photo" : "plan",
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          width,
        );
      }
      await page.locator(".walk-in").click();
      await ready(page);
      await expect(world(page)).toHaveAttribute("data-camera", "first");
      await expect(world(page)).toHaveAttribute("data-place", "taibai");
      await expect(world(page)).toHaveAttribute("data-position", /^129[.]2\d*,-101[.]9/);
      expect(errors).toEqual([]);
    },
  );
}

for (const compact of [false, true]) {
  test.describe(compact ? "portrait exercise film" : "desktop exercise film", () => {
    test.use(
      compact
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1280, height: 800 } },
    );
    test("walk the 2012 film steps and keep the period when coming back", async ({ page }) => {
      test.setTimeout(88000);
      const issues: string[] = [];
      page.on("pageerror", (e) => issues.push(e.message));
      const go = async (l: Locator) => (compact ? l.tap() : l.click());
      await page.goto("/?study=bars&prefetch=0");
      await ready(page);
      await go(page.getByRole("link", { name: "2012 校庆镜头", exact: true }));
      await ready(page);
      const angles = page.locator(".angles");
      await expect(world(page)).toHaveAttribute("data-edition", "2012");
      await expect(world(page)).toHaveAttribute("data-spot", "film");
      await expect(angles.locator("a[aria-current]")).toBeInViewport();
      await expect(page.locator("figcaption p")).toContainText("三级台阶");
      await expect(page.locator("figcaption a").first()).toHaveAttribute(
        "href",
        "https://v.youku.com/v_show/id_XNDg1MTkyNjc2.html",
      );
      await expect(page.locator(".toolbar a").first()).toHaveAttribute("href", "/?study=bars");
      await expect(page.locator(".walk-in")).toHaveAttribute(
        "href",
        "/?place=bars&view=first&edition=2012&spot=film",
      );
      await go(page.locator(".walk-in"));
      await ready(page);
      await expect(world(page)).toHaveAttribute("data-camera", "first");
      await expect(world(page)).toHaveAttribute("data-foot-height", "0.0950");
      await walkTo(page, "w", 1, 27.45, 1);
      await expect(world(page)).toHaveAttribute("data-foot-height", "0.5150");
      expect(new URL(page.url()).searchParams.get("edition")).toBe("2012");
      await walkTo(page, "s", 1, 24.42, -1);
      await expect(world(page)).toHaveAttribute("data-foot-height", "0.0950");
      const key = "world-changsha-mingde.2012.walk.v1";
      const position = async () =>
        page.evaluate(
          (k) =>
            JSON.parse(localStorage.getItem(k) ?? "{}") as {
              x?: number;
              z?: number;
              landscape?: number;
            },
          key,
        );
      await expect.poll(async () => (await position()).z).toBeLessThanOrEqual(24.42);
      expect((await position()).landscape).toBe(3);
      const saved = (await position()).z!;
      await page.reload();
      await ready(page);
      const [x, z] = (await world(page).getAttribute("data-position"))!.split(",").map(Number);
      expect(x).toBeCloseTo(-133, 2);
      expect(z).toBeCloseTo(saved, 2);
      expect(issues).toEqual([]);
    });
  });
}
