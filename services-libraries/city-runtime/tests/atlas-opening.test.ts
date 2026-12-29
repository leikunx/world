import { expect, test } from "bun:test";
import { atlasRequests } from "../src/page";

function fixture() {
  const atlas = { open: false };
  const state = { busy: false };
  const begin = atlasRequests(atlas, () => state.busy);
  return { atlas, state, begin };
}

test("only the last accepted request may draw or report its import error", () => {
  const { atlas, state, begin } = fixture();
  const older = begin()!;
  expect(older.canDraw()).toBeTrue();
  expect(older.canReport()).toBeTrue();
  const next = begin()!;
  expect(older.canDraw()).toBeFalse();
  expect(older.canReport()).toBeFalse();
  state.busy = true;
  expect(begin()).toBeUndefined();
  expect(next.canDraw()).toBeFalse();
  state.busy = false;
  expect(begin(true)).toBeUndefined();
  expect(next.canDraw()).toBeTrue();
  atlas.open = true;
  expect(next.canDraw()).toBeFalse();
  // The current draw or showModal can fail after the dialog has opened.
  expect(next.canReport()).toBeTrue();
});

test("a dismissed swap cannot overwrite a new map or surface an obsolete error", () => {
  const { atlas, state, begin } = fixture();
  atlas.open = true;
  expect(begin()).toBeUndefined();
  const first = begin(true)!;
  expect(first.canDraw()).toBeTrue();
  expect(first.canReport()).toBeTrue();
  state.busy = true;
  expect(first.canDraw()).toBeFalse();
  expect(begin(true)).toBeUndefined();
  state.busy = false;
  const swap = begin(true)!;
  expect(first.canDraw()).toBeFalse();
  expect(first.canReport()).toBeFalse();
  expect(swap.canDraw()).toBeTrue();
  atlas.open = false;
  expect(swap.canDraw()).toBeFalse();
  expect(swap.canReport()).toBeFalse();
  const next = begin()!;
  expect(next.canDraw()).toBeTrue();
  atlas.open = true;
  expect(swap.canReport()).toBeFalse();
});

test("independent dialogs can complete in either order", () => {
  const one = fixture();
  const two = fixture();
  const a = one.begin()!;
  const b = two.begin()!;
  one.begin();
  expect(a.canReport()).toBeFalse();
  expect(b.canDraw()).toBeTrue();
  two.atlas.open = true;
  expect(b.canReport()).toBeTrue();
});
