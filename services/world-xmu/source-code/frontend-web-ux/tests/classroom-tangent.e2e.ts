import { expect, test, type Locator, type Page } from "@playwright/test";
import { curvePoint } from "../src/pages/home/classroom-tangent-graph";
import { schools } from "../src/pages/home/public-places";
import { walkControls } from "./walk-controls";

const school = schools.find(({ key }) => key === "b382462")!;
const center = 2 + (school.width / 2 - 2.22) / 4;
const map = "/?place=" + encodeURIComponent("思明鸟瞰") + "&site=" + school.key + "&quality=mobile";

async function dragChalk(
  page: Page,
  graph: Locator,
  touch: boolean,
  from: number,
  to: number,
  beforeRelease: () => Promise<void>,
) {
  const points = await graph.evaluate(
    (node, coordinates) => {
      const matrix = (node as SVGSVGElement).getScreenCTM()!;
      return coordinates.map(({ x, y }) => {
        const p = new DOMPoint(x, y).matrixTransform(matrix);
        return { x: p.x, y: p.y };
      });
    },
    [curvePoint(from), curvePoint(to)],
  );
  const [start, end] = points as [{ x: number; y: number }, { x: number; y: number }];
  if (touch) {
    const session = await page.context().newCDPSession(page);
    try {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ ...start, id: 1 }],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ ...end, id: 1 }],
      });
      await beforeRelease();
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } finally {
      await session.detach();
    }
    return;
  }
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  try {
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await beforeRelease();
  } finally {
    await page.mouse.up();
  }
}

for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "mouse and keyboard", () => {
    test.describe.configure({ timeout: 130000 });
    if (touch) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

    test("203 offers an optional cosine exercise and awards the dated landing window view", async ({
      page,
    }, info) => {
      const requests: string[] = [];
      page.on("request", (request) => {
        const address = request.url();
        if (/\/classroom-(?:tangent|window).*\.(ts|css)(\?|$)/.test(address))
          requests.push(address);
      });
      const activate = (locator: Locator) => (touch ? locator.tap() : locator.click());
      await page.goto(map);
      await expect(page.locator("#birdName")).toContainText("庄汉水楼");
      await activate(page.locator("#birdWalk"));
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 50000,
      });
      const move = await walkControls(page, school, touch);
      const prompt = page.getByRole("button", { name: "讲台练习 · 找水平切线" });
      const dialog = page.getByRole("dialog", { name: "找一条水平切线" });
      const slider = dialog.getByRole("slider", { name: "粉笔位置" });
      const graph = dialog.locator("svg");
      const result = dialog.locator("#tangentResult");
      const card = dialog.getByRole("figure", { name: "高等数学课程卡" });
      const close = dialog.getByRole("button", { name: "继续参观" });
      const pose = () =>
        page.evaluate(() => ({ player: window.game.player, view: window.game.view }));
      const open = async () => {
        if (touch) await activate(prompt);
        else await page.keyboard.press("e");
        await expect(dialog).toBeVisible();
        await expect(slider).toBeFocused();
      };
      await expect(prompt).toBeHidden();
      await move("w", -1.65);
      await move("w", -11.25);
      await expect(page.locator("#english")).toContainText("2 楼");
      await expect(prompt).toBeHidden();
      await move("d", 3.2);
      await expect(page.locator("#english")).toContainText("203 教室");
      await expect(prompt).toBeHidden();
      await move("d", center);
      await expect(prompt).toBeVisible();
      expect(requests).toEqual([]);

      const before = await pose();
      await open();
      await activate(close);
      await expect(dialog).toBeHidden();
      await expect(prompt).toBeFocused();
      expect(await pose()).toEqual(before);
      expect(requests.some((url) => url.includes("classroom-tangent.ts"))).toBe(true);
      expect(requests.some((url) => url.includes("classroom-window.ts"))).toBe(false);

      await open();
      await dragChalk(page, graph, touch, 16, 12, async () => {
        await expect(slider).toHaveAttribute("aria-valuetext", "x = 1.18");
        await expect(result).toHaveText("");
      });
      await expect(result).toContainText("斜率 ≈ −0.92");
      await expect(card).toBeHidden();
      await dragChalk(page, graph, touch, 12, 32, async () => {
        await expect(slider).toHaveAttribute("aria-valuetext", "x = π");
        await expect(card).toBeHidden();
      });
      await expect(result).toContainText("斜率 = 0");
      // The shared menu sets pale paragraph ink on navy. This card uses paper.
      for (const copy of [result, card.locator(".tangent-equation")]) {
        const contrast = await copy.evaluate((element) => {
          const channels = (color: string) => color.match(/\d+/g)!.slice(0, 3).map(Number);
          const luminance = (color: string) =>
            channels(color).reduce((sum, value, index) => {
              const intensity = value / 255;
              const linear =
                intensity <= 0.04045 ? intensity / 12.92 : ((intensity + 0.055) / 1.055) ** 2.4;
              return sum + [0.2126, 0.7152, 0.0722][index]! * linear;
            }, 0);
          const paper = element.closest("figure, dialog")!;
          return (
            (luminance(getComputedStyle(paper).backgroundColor) + 0.05) /
            (luminance(getComputedStyle(element).color) + 0.05)
          );
        });
        expect(contrast).toBeGreaterThanOrEqual(4.5);
      }
      await expect(card).toContainText("x = π 时，y′ = −sin x = 0");
      await expect(card.locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
      const photo = card.getByRole("img", { name: /思明校区图书馆总馆/ });
      await expect(photo).toBeVisible({ timeout: 15000 });
      const distinctColors = await photo.evaluate((el) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 12;
        const context = canvas.getContext("2d")!;
        context.drawImage(el as HTMLImageElement, 0, 0, 12, 12);
        const { data } = context.getImageData(0, 0, 12, 12);
        const colors = new Set<number>();
        for (let i = 0; i < data.length; i += 4)
          colors.add(data[i]! * 65536 + data[i + 1]! * 256 + data[i + 2]!);
        return colors.size;
      });
      expect(distinctColors).toBeGreaterThan(30);
      await expect(card.getByRole("link", { name: "下载课程卡" })).toHaveAttribute(
        "download",
        /庄汉水楼203.*\.jpg$/,
      );
      expect(requests.some((url) => url.includes("classroom-window.ts"))).toBe(true);
      await page.screenshot({ path: info.outputPath("tangent-course-card.png") });
      if (touch) await activate(close);
      else await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(prompt).toBeFocused();
      await expect(page.locator("#menu")).toBeHidden();
      expect(await pose()).toEqual(before);

      if (!touch) {
        await open();
        await page.keyboard.press("Enter");
        await expect(result).toContainText("斜率 ≈ −1.00");
        for (let i = 0; i < 16; i++) await page.keyboard.press("ArrowRight");
        await expect(slider).toHaveAttribute("aria-valuetext", "x = π");
        await page.keyboard.press("Enter");
        await expect(card).toBeVisible();
        await expect(result).toContainText("斜率 = 0");
        // The shared menu sets pale paragraph ink on navy. This card uses paper.
        for (const copy of [result, card.locator(".tangent-equation")]) {
          const contrast = await copy.evaluate((element) => {
            const channels = (color: string) => color.match(/\d+/g)!.slice(0, 3).map(Number);
            const luminance = (color: string) =>
              channels(color).reduce((sum, value, index) => {
                const intensity = value / 255;
                const linear =
                  intensity <= 0.04045 ? intensity / 12.92 : ((intensity + 0.055) / 1.055) ** 2.4;
                return sum + [0.2126, 0.7152, 0.0722][index]! * linear;
              }, 0);
            const paper = element.closest("figure, dialog")!;
            return (
              (luminance(getComputedStyle(paper).backgroundColor) + 0.05) /
              (luminance(getComputedStyle(element).color) + 0.05)
            );
          });
          expect(contrast).toBeGreaterThanOrEqual(4.5);
        }
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        expect(await pose()).toEqual(before);
      }
      await move("a", -3.2);
      await expect(page.locator("#english")).toContainText("202 教室");
      await expect(prompt).toBeHidden();
      await move("d", 0);
      await move("s", -1.65);
      await move("s", school.approach);
      expect(await page.evaluate(() => window.game.footSupport)).toBeUndefined();
    });
  });
}
