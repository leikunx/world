import type { Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { egret } from "../src/pages/home/outfits";
import type { SaveData, SaveRecord } from "../../backend-service/save";
import { saveKey } from "../src/pages/home/persistence";

export function stored(page: Page): Promise<SaveRecord | null> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), saveKey);
}

// The original v1 format had neither a character nor a mech finish.
export function seedLanyu(page: Page, outfit?: number) {
  const game = new Game();
  game.character = "lanyu";
  game.outfit = outfit ?? egret;
  return seedSave(page, game.snapshot());
}

// Set the origin's storage once, before the game in this page (or its popup) starts.
export function seedSave(page: Page, state: SaveData) {
  return page.context().addInitScript(
    ({ key, data }) => {
      if (location.protocol === "http:" && localStorage.getItem(key) === null)
        localStorage.setItem(key, data);
    },
    { key: saveKey, data: JSON.stringify({ revision: 1, state }) },
  );
}
