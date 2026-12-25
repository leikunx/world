import assert from "node:assert/strict";
import { expect } from "@playwright/test";

// A scene can be playable while models, textures and the live session are
// still loading. Let them finish before a test unloads the whole document.
// The tests continue to report every failed request and HTTP error.
const requests = new WeakMap();
export function watchRequests(page) {
  const pending = new Set();
  let changed = Date.now();
  page.on("request", (request) => pending.add(request));
  const finished = (request) => {
    pending.delete(request);
    changed = Date.now();
  };
  page.on("requestfinished", finished);
  page.on("requestfailed", finished);
  requests.set(page, () => {
    if (pending.size) return [...pending].map((request) => new URL(request.url()).pathname);
    return Date.now() - changed < 500 ? ["settling"] : [];
  });
}

export async function beforeUnload(page) {
  await expect.poll(requests.get(page), { timeout: 30000 }).toEqual([]);
}

export async function checkJourneyHud(page) {
  await page.locator("#onlineOpen.connected").waitFor();
  await page.locator("#cancelTask").waitFor();
  // Test the target of a real pointer hit, including the nested SVG or label.
  const blocked = await page.evaluate(() => {
    const ids = ["cancelTask", "onlineOpen", "chatOpen", "xmu-switch-walk", "view"];
    return ids.filter((id) => {
      const button = document.getElementById(id);
      const { x, y, width, height } = button.getBoundingClientRect();
      return !button.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
  });
  assert.deepEqual(blocked, [], "Route, camera, campus switch and chat must stay reachable");
  const task = await page.locator("#task").boundingBox();
  const live = await page.locator("#onlineDock").boundingBox();
  assert(
    task.y + task.height <= live.y ||
      live.y + live.height <= task.y ||
      task.x + task.width <= live.x ||
      live.x + live.width <= task.x,
    "Multiplayer overlaps the active route",
  );
}
