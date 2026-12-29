import { expect, test, type Page } from "@playwright/test";
import type { WebGLRenderer } from "three";
import { carEditions } from "../../backend-service/save";

// Chrome does not expose resident GPU bytes. Count handles created and
// explicitly released instead, including instance buffers on preview clones.
function instrument() {
  const counts: Record<string, number> = {};
  const api = WebGL2RenderingContext.prototype;
  const handles = new WeakSet<object>();
  for (const kind of [
    "Buffer",
    "Texture",
    "VertexArray",
    "Renderbuffer",
    "Framebuffer",
    "Program",
  ]) {
    counts[kind] = 0;
    for (const op of ["create", "delete"]) {
      const key = op + kind;
      const original = Reflect.get(api, key);
      Reflect.set(api, key, function (this: WebGL2RenderingContext, ...args: unknown[]) {
        const result = Reflect.apply(original, this, args);
        if (op === "create" && result && typeof result === "object") {
          handles.add(result);
          counts[kind]!++;
        }
        if (op === "delete" && args[0] && typeof args[0] === "object" && handles.delete(args[0]))
          counts[kind]!--;
        return result;
      });
    }
  }
  let active: WebGLRenderer | undefined,
    renderers = 0;
  const events = new EventTarget();
  events.addEventListener("observe", (event) => {
    const detail = (event as CustomEvent<WebGLRenderer & { isWebGLRenderer?: boolean }>).detail;
    if (detail?.isWebGLRenderer) {
      active = detail;
      renderers++;
    }
  });
  Object.assign(window, {
    __THREE_DEVTOOLS__: events,
    readGarageResources() {
      if (!active) throw new Error("Missing Three renderer");
      return {
        ...active.info.memory,
        renderers,
        handles: { ...counts },
        lost: active.getContext().isContextLost(),
      };
    },
  });
}

declare global {
  interface Window {
    readGarageResources?: () => {
      geometries: number;
      textures: number;
      renderers: number;
      handles: Record<string, number>;
      lost: boolean;
    };
  }
}

async function sample(page: Page) {
  return page.evaluate(() => window.readGarageResources!());
}

test("each lap through the garage reuses the scene renderer and releases stale preview handles", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(instrument);
  await page.goto("/");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-car-model", "gt3", { timeout: 15000 });
  await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 30000 });
  await page.keyboard.press("j");
  const take = page.locator("#garage .take");
  const first = await sample(page);
  const rows = [];
  // Stay in the same paused showroom so the world's background loading
  // and the default car are identical at each measurement.
  for (let lap = 0; lap < 4; lap++) {
    const start = await page.evaluate(() => performance.now());
    for (const id of ["electric", ...carEditions]) {
      await page.locator('#garage [data-car="' + id + '"]').click();
      await expect(take).toBeEnabled();
      await expect(page.locator("#garage canvas")).toBeVisible();
    }
    const ms = Math.round((await page.evaluate(() => performance.now())) - start);
    const state = await sample(page);
    console.log("C24_RESOURCES", JSON.stringify({ lap, ms, first, state }));
    expect(state.renderers).toBe(1);
    expect(state.lost).toBe(false);
    rows.push(state);
  }
  const warm = rows[1]!,
    last = rows.at(-1)!;
  expect(warm.handles.Buffer).toBeGreaterThan(0);
  expect(last.geometries).toBe(warm.geometries);
  expect(last.textures).toBe(warm.textures);
  expect(last.handles).toEqual(warm.handles);
  await page.keyboard.press("Escape");
  await expect(page.locator("#garage")).toHaveCount(0);
  await expect(world).toHaveAttribute("data-car-model", "gt3");
  const after = await sample(page);
  console.log("C24_RESOURCES", JSON.stringify({ after }));
  expect(after.handles.Framebuffer).toBeLessThan(last.handles.Framebuffer!);
  expect(after.handles.Renderbuffer).toBeLessThan(last.handles.Renderbuffer!);
  expect(after.lost).toBe(false);
  expect(await page.pageErrors()).toEqual([]);
});
