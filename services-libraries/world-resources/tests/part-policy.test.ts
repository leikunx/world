import { expect, test } from "bun:test";
import {
  canPrefetchOn,
  promotePart,
  retryableInterruption,
  type PartDemand,
} from "../src/part-policy";

test("promotion follows the player even after a speculative transfer starts", () => {
  const part: PartDemand = { priority: "low" };
  const loss = new TypeError("interrupted");
  expect(retryableInterruption(part, loss)).toBe(false);
  const first = () => true;
  expect(promotePart(part, "auto", first)).toBe(true);
  expect(part.needed).toBe(first);
  expect(part.priority).toBe("auto");
  expect(retryableInterruption(part, loss)).toBe(true);
  expect(promotePart(part, "auto", () => false)).toBe(false);
  expect(promotePart(part, "low")).toBe(false);
  expect(part.needed).toBe(first);
  expect(promotePart(part, "high")).toBe(true);
  expect(part.needed).toBeUndefined();
  expect(promotePart(part, "high", first)).toBe(false);
  expect(promotePart(part, "auto", first)).toBe(false);
  expect(part.priority).toBe("high");
  expect(part.needed).toBeUndefined();
  expect(retryableInterruption(part, loss)).toBe(true);
  expect(retryableInterruption(part, new Error("HTTP 404"))).toBe(false);
  expect(retryableInterruption(part, new DOMException("stopped", "AbortError"))).toBe(false);
  expect(retryableInterruption(part, { name: "TypeError" })).toBe(false);
});

test("prefetch honors the inclusive link threshold and all constrained network hints", () => {
  expect(canPrefetchOn(undefined)).toBe(true);
  expect(canPrefetchOn({ effectiveType: "4g", downlink: 1.5 })).toBe(true);
  expect(canPrefetchOn({ downlink: 1.49 })).toBe(false);
  expect(canPrefetchOn({ downlink: 0 })).toBe(false);
  expect(canPrefetchOn({ effectiveType: "4g", saveData: true })).toBe(false);
  for (const effectiveType of ["slow-2g", "2g", "3g"]) {
    expect(canPrefetchOn({ effectiveType, downlink: 10 })).toBe(false);
  }
});
