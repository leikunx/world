import { expect, test } from "bun:test";
import { postcardActions } from "../src/postcard-actions";

type Photos = { gallery(): void; id: number };

function player() {
  const events: string[] = [];
  const requests: { finish(): void; fail(): void }[] = [];
  let busy = false;
  let broken = false;
  function show(name: string) {
    busy = true;
    events.push(name);
    if (broken) throw new Error("after opening the sheet");
  }
  const photos = postcardActions({
    load() {
      const id = requests.length + 1;
      return new Promise<Photos>((resolve, reject) => {
        requests.push({
          finish: () => resolve({ id, gallery: () => show("album " + id) }),
          fail: () => reject(new Error("unavailable")),
        });
      });
    },
    available: () => !busy,
    capture: (module) => show("snap " + module.id),
    failed: () => events.push("failed"),
  });
  return {
    photos,
    requests,
    events,
    openSheet() {
      busy = true;
    },
    breakAction() {
      broken = true;
    },
  };
}

test("a new album or capture supersedes both outcomes of the previous request", async () => {
  for (const result of ["finish", "fail"] as const) {
    const { photos, requests, events } = player();
    expect(requests).toHaveLength(0);
    const first = photos.gallery();
    const second = photos.capture();
    expect(requests).toHaveLength(2);
    requests[0]![result]();
    await first;
    expect(events).toEqual([]);
    requests[1]!.finish();
    await second;
    expect(events).toEqual(["snap 2"]);
  }
});

test("leaving the scene or opening a different sheet suppresses late failures and successes", async () => {
  for (const result of ["finish", "fail"] as const) {
    for (const leave of [true, false]) {
      const { photos, requests, events, openSheet } = player();
      const pending = photos.capture();
      if (leave) photos.cancel();
      else openSheet();
      requests[0]![result]();
      await pending;
      expect(events).toEqual([]);
    }
  }
});

test("a current failure can be retried and a late rejection cannot replace that result", async () => {
  const { photos, requests, events } = player();
  const first = photos.capture();
  const current = photos.gallery();
  requests[1]!.fail();
  await current;
  expect(events).toEqual(["failed"]);
  const retry = photos.gallery();
  requests[2]!.finish();
  await retry;
  requests[0]!.fail();
  await first;
  expect(events).toEqual(["failed", "album 3"]);
});

test("an action that throws after opening its own sheet still reports the error", async () => {
  for (const method of ["capture", "gallery"] as const) {
    const { photos, requests, events, breakAction } = player();
    breakAction();
    const pending = photos[method]();
    requests[0]!.finish();
    await pending;
    expect(events).toEqual([method === "capture" ? "snap 1" : "album 1", "failed"]);
  }
});

test("cancelling one game cannot cancel another game or the next request", async () => {
  const a = player();
  const b = player();
  const one = a.photos.gallery();
  const two = b.photos.capture();
  a.photos.cancel();
  const three = a.photos.gallery();
  b.requests[0]!.finish();
  a.requests[0]!.fail();
  a.requests[1]!.finish();
  await Promise.all([one, two, three]);
  expect(a.events).toEqual(["album 2"]);
  expect(b.events).toEqual(["snap 1"]);
});
