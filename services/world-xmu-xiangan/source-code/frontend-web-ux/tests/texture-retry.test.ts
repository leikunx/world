import { expect, test } from "bun:test";
import { decodeDetail } from "../texture-retry";

test("a failed decode retries without repeating successful requests", async () => {
  const waits: number[] = [];
  let requests = 0;
  const image = {};
  const loaded = await decodeDetail(async () => {
    if (++requests < 3) throw Error("temporary");
    return image;
  }, () => true, async ms => { waits.push(ms); });
  expect(loaded).toBe(image);
  expect(requests).toBe(3);
  expect(waits).toEqual([350, 1400]);
});

test("hidden tabs, offline transitions and persistent failures stop retries", async () => {
  for (const allowed of [0, 1, Infinity]) {
    let waits = 0, requests = 0;
    const error = Error("decode");
    await expect(decodeDetail(async () => {
      requests++;
      throw error;
    }, () => waits < allowed, async () => { waits++; })).rejects.toBe(error);
    expect(requests).toBe(allowed === Infinity ? 3 : 1);
    expect(waits).toBe(Math.min(allowed, 2));
  }
});
