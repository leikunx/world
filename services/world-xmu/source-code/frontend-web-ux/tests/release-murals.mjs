// Use a packed site and a clean, isolated context. Exercise real transfer
// chunks without intercepting responses, so the HTTP cache remains active.
import assert from "node:assert/strict";
import { expect } from "@playwright/test";

const painting =
  /^\/assets\/materials\/mural-(?:\d{3}(?:-far)?|strip-\d{2}-far)-[0-9a-f]{16}\.part$/;
const transfers = (requests) => requests.filter((url) => painting.test(url));
const full = (requests) => transfers(requests).filter((url) => !url.includes("-far-"));

function constrained() {
  Object.defineProperty(navigator, "connection", {
    value: Object.assign(new EventTarget(), { effectiveType: "3g", saveData: true }),
    configurable: true,
  });
}

export function muralChecks(origin) {
  const view = new URL("/?scene=furong-murals", origin).href;
  async function chooseOfflineMural(page, requests) {
    await page.addInitScript(constrained);
    const world = page.locator("#world");
    await page.goto(new URL("/?scene=shangxian-bars", origin).href);
    await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 60000 });
    assert.deepEqual(transfers(requests), []);
    assert(!requests.some((url) => url.includes("/furong-art-")));
    await page.locator("#placeStudy").selectOption("scene-furong-murals");
    const boat = async () => {
      await expect(world).toHaveAttribute("data-mural-number", "69", { timeout: 30000 });
      await expect(page.locator("#sceneName")).toHaveText("厦大龙舟队");
    };
    await boat();
    await page.waitForTimeout(800);
    assert.match(transfers(requests)[0], /\/mural-069-[0-9a-f]{16}\.part$/);
    assert.equal(full(requests).length, 1);
    assert(transfers(requests).length < 6);
    const picker = page.locator("#muralPicker");
    await page.context().setOffline(true);
    try {
      await picker.selectOption("3");
      await expect(world).not.toHaveAttribute("data-mural-number", /\d/);
      await picker.selectOption("0");
      await boat();
      assert.equal(full(requests).filter((path) => path.includes("mural-069-")).length, 1);
      await picker.selectOption("98");
      await expect(world).not.toHaveAttribute("data-mural-number", /\d/);
    } finally {
      await page.context().setOffline(false);
    }
    await expect(world).toHaveAttribute("data-murals", "ready", { timeout: 30000 });
    await expect(world).toHaveAttribute("data-mural-number", "99");
    await picker.selectOption("0");
    await boat();
    assert.equal(full(requests).filter((path) => path.includes("mural-069-")).length, 1);
  }

  async function returnToMurals(page, requests) {
    await page.addInitScript(constrained);
    for (const visit of [1, 2]) {
      await page.goto(view);
      await expect(page.locator("#world")).toHaveAttribute("data-mural-number", "69", {
        timeout: 60000,
      });
      await page.waitForTimeout(650);
      const sizes = await page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .filter((e) => e.name.includes("/materials/mural-"))
          .map((e) => [e.transferSize, e.encodedBodySize]),
      );
      assert(sizes.length > 0 && sizes.length < 6);
      // Vite preview revalidates with 304. An immutable release can skip the network entirely.
      assert(
        sizes.every(([sent, body]) => body > 0 && (visit === 1 ? sent >= body : sent <= 300)),
        JSON.stringify({ visit, sizes }),
      );
      assert.equal(full(requests).length, visit);
      if (visit === 1) await page.goto("about:blank");
    }
  }
  async function alongTheWalls(page, requests) {
    await page.addInitScript(constrained);
    await page.goto(view);
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-mural-number", "69", { timeout: 60000 });
    const picker = page.locator("#muralPicker");
    const first = requests.length;
    await picker.selectOption("100");
    await expect(page.locator("#sceneName")).toHaveText("往海韵园");
    await expect(world).not.toHaveAttribute("data-mural-number", /\d/);
    await expect(world).toHaveAttribute("data-murals", "ready", { timeout: 30000 });
    const fresh = transfers(requests.slice(first));
    const pages = fresh.filter((p) => p.includes("mural-strip-"));
    assert(pages.length >= 1 && pages.length <= 4, JSON.stringify(fresh));
    assert(new Set(pages).size === pages.length);
    assert(full(fresh).length <= 5);
    const last = requests.length;
    await picker.selectOption("0");
    await expect(world).toHaveAttribute("data-mural-number", "69", { timeout: 30000 });
    assert(!transfers(requests.slice(last)).some((path) => path.includes("mural-069-")));
  }
  return [chooseOfflineMural, returnToMurals, alongTheWalls];
}
