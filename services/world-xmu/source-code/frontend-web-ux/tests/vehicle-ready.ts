import type { Page } from "@playwright/test";

// The HUD reports "walk" before the first actor frame. E is accepted once
// either vehicle body has joined the scene, including the light preview.
export async function waitForCar(page: Page) {
  await page.locator('#world[data-car-preview="gt3"], #world[data-car-model="gt3"]').waitFor();
}
