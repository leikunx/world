import { expect, test } from "@playwright/test";

type Observations = {
  stones: string[];
  ink: number;
  headings: string[];
};
type Instrumented = Window & { painting?: Observations };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    const observed: Observations = { stones: [], ink: 0, headings: [] };
    (window as Instrumented).painting = observed;
    const writing = new WeakMap<HTMLCanvasElement, string>();
    const pen = CanvasRenderingContext2D.prototype;
    const fill = pen.fillText;
    pen.fillText = function (...args) {
      const word = args[0];
      const canvas = this.canvas;
      // Trace the glyphs in the actual uploaded textures. The stone
      // cutters draw a highlight, a recess and the coloured stroke.
      if (canvas.width === 768) {
        observed.ink++;
        const text = writing.get(canvas) ?? "";
        if (!text.endsWith(word)) writing.set(canvas, text + word);
      }
      // The market fascia and the neighbourhood enamel atlas are built
      // near opposite ends of the same district import.
      if (
        (canvas.width === 1024 && canvas.height === 768) ||
        (canvas.width === 2048 && canvas.height === 1280)
      ) {
        const heading = document.getElementById("world")?.dataset.heading;
        if (heading && observed.headings.at(-1) !== heading) observed.headings.push(heading);
      }
      return fill.apply(this, args);
    };
    const gl = WebGL2RenderingContext.prototype;
    for (const key of ["texImage2D", "texSubImage2D"] as const) {
      Object.defineProperty(gl, key, {
        configurable: true,
        writable: true,
        value: new Proxy(gl[key], {
          apply(send, target, args) {
            const result = Reflect.apply(send, target, args);
            const canvas = args.at(-1);
            if (canvas instanceof HTMLCanvasElement) {
              const text = writing.get(canvas);
              if (text && ["堅苦真誠", "時務雖倒而明德方興", "止於至善"].includes(text))
                observed.stones.push(text);
            }
            return result;
          },
        }),
      });
    }
  });
});

test("only visible inscriptions upload at entry, and a second turn reuses their pixels", async ({
  page,
}) => {
  await page.goto("/?place=motto-stone&view=first&prefetch=0");
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 25000 });
  const read = () => page.evaluate(() => (window as Instrumented).painting!);
  const start = await read();
  expect(start.stones).toEqual(["堅苦真誠"]);
  expect(start.ink).toBe(12);
  const turn = async () => {
    await page.keyboard.down("ArrowRight");
    try {
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            let previous = Number(document.getElementById("world")!.dataset.heading),
              turned = 0;
            function check() {
              const next = Number(document.getElementById("world")!.dataset.heading);
              turned += Math.atan2(Math.sin(next - previous), Math.cos(next - previous));
              previous = next;
              if (turned >= Math.PI * 2) resolve();
              else requestAnimationFrame(check);
            }
            requestAnimationFrame(check);
          }),
      );
    } finally {
      await page.keyboard.up("ArrowRight");
    }
  };
  await turn();
  const first = await read();
  expect(first.stones.sort()).toEqual(["堅苦真誠", "時務雖倒而明德方興", "止於至善"].sort());
  await turn();
  const next = await read();
  expect(next.ink).toBe(first.ink);
  expect(next.stones.sort()).toEqual(first.stones);
});

test("the first turn onto Shuxiang Road keeps moving while the district is prepared once", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (/\/streets-.*\.js$/.test(r.url())) requests.push(r.url());
  });
  await page.goto("/?place=gate&view=first&prefetch=0");
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 25000 });
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-district", "off");
  expect(requests).toHaveLength(0);
  const origin = await world.getAttribute("data-position");
  await page.keyboard.down("ArrowRight");
  try {
    await expect(world).toHaveAttribute("data-district", "ready", { timeout: 15000 });
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  const headings = await page.evaluate(() => (window as Instrumented).painting!.headings);
  expect(new Set(headings).size).toBeGreaterThan(1);
  expect(requests).toHaveLength(1);
  await expect(world).toHaveAttribute("data-position", origin!);
});
