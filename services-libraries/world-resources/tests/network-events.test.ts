import { expect, test } from "bun:test";
import { watchNetworkChanges } from "../src/network-events";

test("a page can listen on an add-only connection, a temporary view cannot", () => {
  const listeners: string[] = [];
  const addOnly = {
    addEventListener(type: string) {
      listeners.push(type);
    },
  };
  const change = () => {};
  expect(watchNetworkChanges(addOnly, change, "view")).toBeUndefined();
  expect(listeners).toEqual([]);
  watchNetworkChanges(addOnly, change, "page");
  expect(listeners).toEqual(["change"]);
});

test("estimates can exist without a usable change event", () => {
  for (const link of [undefined, { saveData: true }, { addEventListener: 1 }]) {
    for (const lifetime of ["page", "view"] as const)
      expect(watchNetworkChanges(link as Partial<EventTarget>, () => {}, lifetime)).toBeUndefined();
  }
});

test("detaching one view leaves page and other view subscriptions alone", () => {
  const link = new EventTarget();
  const seen: number[] = [];
  watchNetworkChanges(link, () => seen.push(0), "page");
  const first = watchNetworkChanges(link, () => seen.push(1), "view");
  const second = watchNetworkChanges(link, () => seen.push(2), "view");
  link.dispatchEvent(new Event("change"));
  first!();
  link.dispatchEvent(new Event("change"));
  second!();
  link.dispatchEvent(new Event("change"));
  expect(seen).toEqual([0, 1, 2, 0, 2, 0]);
});
