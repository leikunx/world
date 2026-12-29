import { expect, test } from "bun:test";
import { atlasRequest } from "../src/atlas";

test("a late failure cannot replace the newer route's progress", async () => {
  const route = atlasRequest();
  const first = route.begin();
  let status = "loading";
  const failed = Promise.reject(new Error("old route")).catch(() => {
    if (first.current) status = "failed";
    first.finish();
  });
  const next = route.begin();
  status = "playing";
  await failed;
  expect(status).toBe("playing");
  expect(next.current).toBe(true);
  next.finish();
  expect(next.current).toBe(false);
});

test("leaving a place releases its button even if the same model is requested again", async () => {
  const entry = atlasRequest();
  const button = { disabled: false };
  const first = entry.begin(button);
  expect(button.disabled).toBe(true);
  const model = Promise.resolve("inside");
  const firstVisit = model.then(() => {
    const open = first.current;
    first.finish();
    return open;
  });
  entry.cancel();
  expect(button.disabled).toBe(false);
  expect(first.current).toBe(false);
  const second = entry.begin(button);
  expect(await firstVisit).toBe(false);
  expect(button.disabled).toBe(true);
  expect(second.current).toBe(true);
  second.finish();
  expect(button.disabled).toBe(false);
});

test("only the replaced action releases a button and maps stay independent", () => {
  const a = atlasRequest();
  const one = { disabled: false },
    two = { disabled: false };
  const other = atlasRequest().begin();
  const previous = a.begin(one);
  const next = a.begin(two);
  expect(previous.current).toBe(false);
  expect(one.disabled).toBe(false);
  expect(two.disabled).toBe(true);
  previous.finish();
  expect(two.disabled).toBe(true);
  a.cancel();
  a.cancel();
  next.finish();
  expect(two.disabled).toBe(false);
  expect(other.current).toBe(true);
});
