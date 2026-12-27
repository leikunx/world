import { afterEach, expect, mock, test } from "bun:test";
import {
  downloadWardrobePhoto,
  encodeWardrobePhoto,
  readWardrobePhoto,
  saveWardrobePhoto,
  type WardrobePhotoId,
} from "../src/pages/home/wardrobe-album";

const png = "image/png";
const fixturePng = (base64: string) =>
  new Blob([Uint8Array.from(Buffer.from(base64, "base64"))], { type: png });
const swan = fixturePng(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNg+M8AAAICAQB7CYF4AAAAAElFTkSuQmCC",
);
const kite = fixturePng(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
);
const retake = fixturePng(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC",
);
const original = ["indexedDB", "document"].map(
  (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
);

function stub(key: string, value: unknown) {
  Object.defineProperty(globalThis, key, { configurable: true, value });
}

afterEach(() => {
  for (const [key, descriptor] of original) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

function albumFixture() {
  const state = {
    photos: new Map<string, Blob>(),
    opened: 0,
    closed: 0,
    waitForCommit: Promise.resolve(),
    abortWith: undefined as DOMException | undefined,
  };
  const close = () => state.closed++;
  const db = {
    close,
    createObjectStore: (name: string) => expect(name).toBe("confirmed"),
    transaction(name: string, mode: string) {
      expect(name).toBe("confirmed");
      const task = {
        error: undefined as DOMException | undefined,
        oncomplete: mock(),
        onabort: mock(),
        objectStore: (store: string) => {
          expect(store).toBe("confirmed");
          return {
            get(id: string) {
              expect(mode).toBe("readonly");
              queueMicrotask(() => task.oncomplete());
              return { result: state.photos.get(id) };
            },
            put(image: Blob, id: string) {
              expect(mode).toBe("readwrite");
              const request = { result: id, error: null, onsuccess: mock() };
              queueMicrotask(() => request.onsuccess());
              void state.waitForCommit.then(() => {
                task.error = state.abortWith;
                if (task.error) task.onabort();
                else {
                  state.photos.set(id, image);
                  task.oncomplete();
                }
              });
              return request;
            },
          };
        },
      };
      return task;
    },
  };
  stub("indexedDB", {
    open(name: string, version: number) {
      expect(name).toBe("siming-wardrobe-photos");
      expect(version).toBe(1);
      const first = ++state.opened === 1;
      const request = { result: db, onsuccess: mock(), onupgradeneeded: mock() };
      queueMicrotask(() => {
        if (first) request.onupgradeneeded();
        request.onsuccess();
      });
      return request;
    },
  });
  return state;
}

function frozenCanvas(image: Blob | null) {
  const toBlob = mock((receive: BlobCallback) => receive(image));
  return { canvas: { toBlob } as unknown as HTMLCanvasElement, toBlob };
}

test("encodes the frozen image as a single lossless PNG and detects encoding failure", async () => {
  const { canvas, toBlob } = frozenCanvas(swan);
  expect(await encodeWardrobePhoto(canvas)).toBe(swan);
  expect(toBlob).toHaveBeenCalledTimes(1);
  expect(toBlob).toHaveBeenCalledWith(expect.any(Function), png);
  await expect(encodeWardrobePhoto(frozenCanvas(null).canvas)).rejects.toThrow("encode");
});

test("returns only committed originals and replaces each subject independently", async () => {
  const db = albumFixture();
  expect(await readWardrobePhoto("swan")).toBeUndefined();
  const commit = Promise.withResolvers<void>();
  db.waitForCommit = commit.promise;
  let completed = false;
  const pending = saveWardrobePhoto("swan", swan).then(() => (completed = true));
  try {
    await Bun.sleep(0);
    expect(completed).toBe(false);
    expect(db.photos.size).toBe(0);
  } finally {
    commit.resolve();
  }
  await pending;
  expect(await (await readWardrobePhoto("swan"))?.bytes()).toEqual(await swan.bytes());
  await saveWardrobePhoto("kite", kite);
  await saveWardrobePhoto("swan", retake);
  expect(await (await readWardrobePhoto("swan"))?.bytes()).toEqual(await retake.bytes());
  expect(await (await readWardrobePhoto("kite"))?.bytes()).toEqual(await kite.bytes());
  expect(db.photos.size).toBe(2);
  expect(db.closed).toBe(db.opened);
});

test("an unconfirmed or quota-aborted replacement preserves the last confirmation", async () => {
  const db = albumFixture();
  await saveWardrobePhoto("swan", swan);
  const retry = await encodeWardrobePhoto(frozenCanvas(retake).canvas);
  expect(await (await readWardrobePhoto("swan"))?.bytes()).toEqual(await swan.bytes());
  db.abortWith = new DOMException("Photo quota exceeded", "QuotaExceededError");
  await expect(saveWardrobePhoto("swan", retry)).rejects.toThrow("Photo quota exceeded");
  expect(await (await readWardrobePhoto("swan"))?.bytes()).toEqual(await swan.bytes());
  expect(db.closed).toBe(db.opened);
});

test("rejects excess bytes and unknown slots before opening storage", async () => {
  const db = albumFixture();
  const oversized = new Blob([new Uint8Array(16 * 1024 * 1024 + 1)], { type: png });
  await expect(saveWardrobePhoto("swan", oversized)).rejects.toThrow("too large");
  await expect(saveWardrobePhoto("third" as WardrobePhotoId, swan)).rejects.toThrow("slot");
  expect(db.opened).toBe(0);
});

test("a blocked album reports failure and closes a later opening", async () => {
  const close = mock();
  const request = { result: { close }, onblocked: mock(), onsuccess: mock() };
  stub("indexedDB", {
    open() {
      queueMicrotask(() => request.onblocked());
      return request;
    },
  });
  await expect(readWardrobePhoto("swan")).rejects.toThrow("blocked");
  request.onsuccess();
  expect(close).toHaveBeenCalledTimes(1);
});

test("downloads the same PNG bytes even when the browser denies album storage", async () => {
  stub("indexedDB", {
    open() {
      throw new DOMException("Album storage denied", "SecurityError");
    },
  });
  await expect(saveWardrobePhoto("swan", swan)).rejects.toThrow("Album storage denied");
  const link = { href: "", download: "", click: mock(), remove: mock() };
  stub("document", { createElement: () => link, body: { append: mock() } });
  downloadWardrobePhoto("swan", swan);
  try {
    expect(link.download).toBe("芙蓉湖-黑天鹅.png");
    expect(link.click).toHaveBeenCalledTimes(1);
    expect(link.remove).toHaveBeenCalledTimes(1);
    expect(await (await fetch(link.href)).bytes()).toEqual(await swan.bytes());
  } finally {
    URL.revokeObjectURL(link.href);
  }
});
