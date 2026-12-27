import { expect, test } from "bun:test";
import { Game } from "../src/pages/home/game";
import { canOpenMailbox } from "../src/pages/home/mailbox-approach";
import {
  forgetMailboxPhoto,
  recentMailboxPhoto,
  rememberMailboxPhoto,
} from "../src/pages/home/mailbox-capture";

test("the mailbox opens from the modeled front path on foot", () => {
  const game = new Game();
  for (const [x, z, visible] of [
    [-1144.12, -340.43, true],
    [-1146.35, -346.51, true],
    [-1149.01, -341.03, true],
    [-1145, -333, false],
    [-1157.55, -359.93, false],
    [-1147.55, -349.95, false],
  ] as const) {
    game.player = { x, z, yaw: 0 };
    expect(canOpenMailbox(game)).toBe(visible);
  }
  game.player = { x: -1144.12, z: -340.43, yaw: 0 };
  expect(canOpenMailbox(game)).toBe(true);
  game.driving = true;
  expect(canOpenMailbox(game)).toBe(false);
  game.driving = false;
  game.biking = true;
  expect(canOpenMailbox(game)).toBe(false);
  game.biking = false;
  game.passengerY = 3.4;
  expect(canOpenMailbox(game)).toBe(false);
  game.passengerY = undefined;
  game.toggleFlight();
  expect(game.flying).toBe(true);
  expect(canOpenMailbox(game)).toBe(false);
});

test("a successful capture retains its Blob and its own walking coordinates", () => {
  const image = new Blob(["camera frame"], { type: "image/png" });
  const target = { x: -645, z: -403, name: "  逸夫楼  ", key: "b382466" };
  rememberMailboxPhoto(image, target);
  const first = recentMailboxPhoto()!;
  expect(first.image).toBe(image);
  expect(first.target).toEqual({ x: -645, z: -403, name: "逸夫楼" });
  expect(first.at).toBeGreaterThan(0);
  for (const [candidate, destination] of [
    [new Blob(), target],
    [image, { ...target, x: Infinity }],
    [image, { ...target, z: NaN }],
    [image, { ...target, name: "   " }],
  ] as const) {
    rememberMailboxPhoto(candidate, destination);
    expect(recentMailboxPhoto()).toBe(first);
  }
  const newer = new Blob(["another frame"], { type: "image/png" });
  rememberMailboxPhoto(newer, { ...target, name: "下一处" });
  const latest = recentMailboxPhoto()!;
  expect(latest.image).toBe(newer);
  expect(latest.id).not.toBe(first.id);
  forgetMailboxPhoto(first.id);
  expect(recentMailboxPhoto()).toBe(latest);
  forgetMailboxPhoto(latest.id);
  expect(recentMailboxPhoto()).toBeUndefined();
});
