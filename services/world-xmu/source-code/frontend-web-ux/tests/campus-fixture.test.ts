import { expect, test } from "bun:test";
import { campusScene } from "./campus-fixture";

test("campus fixtures isolate players, collision data and scene edits within one worker", () => {
  const document = Object.getOwnPropertyDescriptor(globalThis, "document");
  const { game, scene } = campusScene(false);
  const x = game.obstacles[0]!.x;
  const count = game.obstacles.length;
  const player = { ...game.player };
  const position = scene.children[0]!.position.clone();
  const attendants = game.walks!.attendants.length;
  const paving = scene.userData.pavedAreas.length;

  game.player.x += 5;
  game.obstacles[0]!.x += 10;
  game.obstacles.pop();
  game.walks!.attendants.push({ x: 0, y: 0, z: 0, cashier: false, angle: 0 });
  scene.children[0]!.position.x += 10;
  scene.userData.pavedAreas.pop();
  const fresh = campusScene(false);
  expect(fresh.game.player).toEqual(player);
  expect(fresh.game.obstacles).toHaveLength(count);
  expect(fresh.game.obstacles[0]!.x).toBe(x);
  expect(fresh.game.walks!.attendants).toHaveLength(attendants);
  expect(fresh.scene.children[0]!.position).toEqual(position);
  expect(fresh.scene.userData.pavedAreas).toHaveLength(paving);
  expect(Object.getOwnPropertyDescriptor(globalThis, "document")).toEqual(document);
});
