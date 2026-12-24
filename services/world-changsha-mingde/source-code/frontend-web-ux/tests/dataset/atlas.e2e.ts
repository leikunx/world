import { expect, test, type Page } from "@playwright/test";

async function ready(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
}
test.use({ reducedMotion: "reduce" });
test("finds the wall by inscription and the pavilion by number and walks from each viewpoint", async ({
  page,
}) => {
  for (const [term, id, name] of [
    ["院士摇篮", "academicians", "院士墙"],
    ["010", "chuci", "楚辞亭"],
  ] as const) {
    await ready(page, "/sky-view?mode=sandbox&view=overview&prefetch=0");
    await page.locator("#browse").click();
    const field = page.locator("#search");
    await field.fill(term);
    await field.press("Enter");
    await expect(page.locator("#name")).toHaveText(name);
    await expect(page.locator("#world")).toHaveAttribute("data-place", id);
    await expect(page.locator("#world")).toHaveAttribute("data-zones", /north/);
    await page.locator("#next").click();
    await expect(page.locator("#enter")).toHaveAttribute(
      "href",
      new RegExp("place=" + id + "&angle=2&view=first"),
    );
    await page.locator("#enter").click();
    await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk", { timeout: 16000 });
    await expect(page.locator("#place")).toHaveText(name);
    await expect(page.locator("#world")).toHaveAttribute("data-camera", "first");
  }
});
test("route picker is on demand, reverses and lets a player resume or take over", async ({
  page,
}) => {
  const chunks: string[] = [];
  page.on("request", (r) => {
    if (/\/trails-.*\.js/.test(r.url())) chunks.push(r.url());
  });
  await ready(page, "/?place=gate&prefetch=0");
  await page.locator("#map").click();
  await page.locator("#buildings").click();
  await expect(page.locator('[data-entry="academicians"]')).toBeAttached();
  await expect(page.locator('[data-entry="chuci"]')).toBeAttached();
  expect(chunks).toHaveLength(0);
  await page.locator(".visit-trails summary").click();
  const select = page.getByLabel("选择校园路线");
  await expect(select).toHaveValue("R20");
  await expect(select.locator("option")).toHaveCount(24);
  await expect(page.locator(".visit-trails p")).toContainText("院士墙");
  await expect(page.locator(".visit-trails p")).toContainText("楚辞亭");
  expect(chunks).toHaveLength(1);
  await select.selectOption("R04");
  await expect(page.getByRole("link", { name: "反向走" })).toHaveAttribute(
    "href",
    /route=R04.*reverse=1/,
  );
  await page.getByRole("link", { name: "反向走" }).click();
  const c = page.locator("#world");
  await expect(c).toHaveAttribute("data-mode", "guided", { timeout: 16000 });
  await expect(c).toHaveAttribute("data-camera", "first");
  await page.locator("#guide").click();
  await expect(c).toHaveAttribute("data-mode", "walk");
  await expect(page.locator("#guide")).toHaveAttribute("aria-label", "继续漫游");
  const position = await c.getAttribute("data-position");
  await page.keyboard.press("g");
  await expect(c).toHaveAttribute("data-mode", "guided");
  await expect.poll(() => c.getAttribute("data-position")).not.toBe(position);
  await page.keyboard.down("w");
  try {
    await expect(c).toHaveAttribute("data-mode", "walk");
  } finally {
    await page.keyboard.up("w");
  }
  await expect(page.locator("#guide")).toHaveAttribute("aria-label", "自动漫游");
});
test("the first frame of a walk and a compact stop caption leave the view control free", async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await ready(page, "/?route=R20&view=first&prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "guided");
  await expect(page.locator("#ribbon")).toContainText("书形雕塑");
  const a = await page.locator("#ribbon").boundingBox(),
    b = await page.locator("#viewpoint").boundingBox();
  expect(a && b && (a.y >= b.y + b.height || a.x + a.width <= b.x)).toBe(true);
});
test("23 principal subjects and the wall each render five distinct views", async ({ page }) => {
  test.setTimeout(160000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  const sent: string[] = [];
  page.on("request", (r) => sent.push(new URL(r.url()).pathname));
  await ready(page, "/sky-view?mode=sandbox&view=overview&prefetch=0");
  const ids = [
    "001",
    "003",
    "004",
    "005",
    "007",
    "010",
    "011",
    "012",
    "013",
    "019",
    "022",
    "023",
    "024",
    "025",
    "026",
    "027",
    "028",
    "029",
    "042",
    "044",
    "045",
    "053",
    "054",
    "055",
  ];
  expect(sent.some((s) => s.includes("/elevations-"))).toBe(false);
  for (const id of ids) {
    await page.locator("#browse").click();
    const field = page.locator("#search");
    await field.fill(id);
    const match = page.locator("#scenes button").first();
    await expect(match).toContainText(id + " · ");
    const location = await match.getAttribute("data-id");
    await field.press("Enter");
    const st = page.locator("#world");
    await expect(st).toHaveAttribute("data-place", location!);
    await page.locator("#elevations").click();
    const box = page.locator("#study");
    const canvas = box.locator("canvas");
    await expect(canvas, id).toBeVisible({ timeout: 12000 });
    const signatures = new Set<number>();
    const names = ["正面", "背面", "左侧", "右侧", "俯视"];
    for (const [i, name] of names.entries()) {
      await box.getByRole("button", { name, exact: true }).click();
      await expect(canvas).toHaveAttribute("data-view", String(i + 1));
      const ink = await canvas.evaluate((c: HTMLCanvasElement) => {
        const ctx = c.getContext("2d")!,
          pixels = ctx.getImageData(0, 0, c.width, c.height).data;
        let signature = 0,
          n = 0,
          total = 0;
        for (let j = 0; j < pixels.length; j += 356) {
          const pixel = pixels[j]! + 256 * pixels[j + 1]! + 65536 * pixels[j + 2]!;
          if (pixel !== 0xedf4f4) n++;
          total++;
          signature = (Math.imul(31, signature) + pixel) | 0;
        }
        return { amount: n / total, signature };
      });
      expect(ink.amount, id + name).toBeGreaterThan(0.003);
      expect(ink.amount, id + name).toBeLessThan(0.97);
      signatures.add(ink.signature);
    }
    expect(signatures.size, id).toBe(5);
    await page.keyboard.press("Escape");
    await expect(box).toBeHidden();
    await expect(st).toHaveAttribute("data-place", location!);
    await expect(canvas).toHaveCount(0);
  }
  expect(errors).toEqual([]);
  expect(sent.filter((s) => s.includes("/elevations-"))).toHaveLength(1);
  expect(sent.filter((s) => s.includes("/test/") || s.includes("/dataset/"))).toEqual([]);
});

test.describe("touch", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  test("switch and enlarge a pavilion view without switching the white campus underneath", async ({
    page,
  }) => {
    await ready(page, "/sky-view?place=010&mode=whitebox&prefetch=0&elevation=top");
    const box = page.locator("#study");
    await expect(box.locator("canvas")).toHaveAttribute("data-view", "5", { timeout: 18000 });
    const front = box.getByRole("button", { name: "正面", exact: true });
    await front.tap();
    await expect(front).toHaveAttribute("aria-pressed", "true");
    await box.getByRole("button", { name: "放大", exact: true }).tap();
    await expect(box.locator(".study-paper")).toHaveClass(/actual/);
    await page.setViewportSize({ width: 844, height: 390 });
    await box.getByRole("button", { name: "适应窗口", exact: true }).tap();
    await expect(box.locator("canvas")).toBeInViewport({ ratio: 0.95 });
    expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.locator("#close-study").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-model", "white");
    await expect(page.locator("#world")).toHaveAttribute("data-place", "chuci");
  });
});

test("the pavilion forecourt works without a named destination", async ({ page }) => {
  await ready(page, "/?land=108.45,-99,0&view=first&prefetch=0");
  const canvas = page.locator("#world");
  await expect(canvas).toHaveAttribute("data-location", "chuci");
  await expect(page.locator("#place")).toHaveText("楚辞亭");
  await expect(page.locator("#district")).toHaveText("湖畔");
});

test("a paused route keeps both the destination and current position", async ({ page }) => {
  await ready(page, "/?route=R20&view=first&prefetch=0");
  const canvas = page.locator("#world");
  await expect(canvas).toHaveAttribute("data-mode", "guided");
  await page.keyboard.press("g");
  await expect(canvas).toHaveAttribute("data-mode", "walk");
  await expect(canvas).toHaveAttribute("data-place", "trail-R20-1");
  await expect(canvas).toHaveAttribute("data-location", /^(trail-R20-0|book|plaza)$/);
  await expect(page.locator("#place")).toHaveText("太白桥");
  await expect(page.locator("#district")).toHaveText(/^暂停于 前坪/);
  await page.keyboard.press("g");
  await expect(canvas).toHaveAttribute("data-mode", "guided");
  await expect(page.locator("#district")).toHaveText("前往 太白桥");
});
