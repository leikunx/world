import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../app";
import { openSaves } from "../store";

// Blank monochrome squares, never a real invitation.
const first = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAYAAAAGAAQAAAACMvIgSAAAAKUlEQVR4nO3BAQEAAAABINNNN0SVBgAAAAAAAAAAAAAAAAAAAAAA4MoACysAgcCIwnsAAAAASUVORK5CYII=",
  "base64",
);
const second = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAYEAAAGBAQAAAACoIjCJAAAAKklEQVR4nO3BIQEAAAACIKc73RsGIA0AAAAAAAAAAAAAAAAAAAAAAAAcG+XdAIGc/66dAAAAAElFTkSuQmCC",
  "base64",
);

test("the invitation is read-only, expires on the server and rotates without a restart", async () => {
  const dir = mkdtempSync(join(tmpdir(), "xmu-invite-"));
  const path = join(dir, "player-group.bin");
  const store = openSaves(dir);
  const handler = createApp(store, null, undefined, path);
  const get = async (method = "GET") =>
    handler(new Request("http://localhost/api/player-group", { method }));
  const replace = (deadline: number, image: Uint8Array) =>
    writeFileSync(path, Buffer.concat([Buffer.from(deadline + "\n"), image]));
  try {
    expect((await get()).status).toBe(204);
    expect((await get("POST")).status).toBe(405);
    const until = Date.now() + 3600000;
    for (const invalid of [
      new Uint8Array(70000),
      new Uint8Array([1, 2, 3]),
      first.subarray(0, 45),
      Buffer.concat([first.subarray(0, 24), Buffer.from([8]), first.subarray(25)]),
    ]) {
      replace(until, invalid);
      expect((await get()).status).toBe(204);
    }
    replace(Date.now() + 8 * 86400000, first);
    expect((await get()).status).toBe(204);
    replace(Date.now() - 1, first);
    expect((await get("HEAD")).status).toBe(204);
    replace(until, first);
    const head = await get("HEAD");
    expect(head.status).toBe(200);
    expect(head.headers.get("cache-control")).toContain("no-store");
    expect(head.headers.get("set-cookie")).toBeNull();
    expect(head.headers.get("x-group-expires")).toEqual(String(until));
    expect(Number(head.headers.get("x-group-ttl"))).toBeGreaterThan(0);
    expect(await head.text()).toBe("");
    const image = await get();
    expect(image.headers.get("content-type")).toBe("image/png");
    expect(Buffer.from(await image.arrayBuffer())).toEqual(first);
    replace(until + 1000, second);
    expect(Buffer.from(await (await get()).arrayBuffer())).toEqual(second);
    replace(Date.now() - 60, second);
    expect((await get()).status).toBe(204);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
