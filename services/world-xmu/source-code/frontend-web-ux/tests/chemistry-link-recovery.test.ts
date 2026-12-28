import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { chemistryLinkEye } from "../src/pages/home/chemistry-camera";
import { linkGuardU, linkTurnU } from "../src/pages/home/chemistry-link-plan";
import {
  chemistryLinkRecovery,
  chemistryLinkStatus,
  linkForward,
} from "../src/pages/home/chemistry-link-status";
import { linkReturnSign, linkSignDepth } from "../src/pages/home/chemistry-link-signs";
import { hallFrame, hallLocal, hallPoint, hallStairs } from "../src/pages/home/chemistry-plan";
import { chemistryLink } from "../src/pages/home/chemistry-link";
import { chemistryStairs } from "../src/pages/home/chemistry-stairs";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { grid, gridHeights } from "../src/pages/home/heightmap";

const center = hallStairs.landingFront / 2;
const dt = 1 / 60;
const archived = { x: -1041.74, z: -435.82, yaw: -6.1 };
const savedWallView = -6.0625;
const savedPitch = 0.08;
const linkName = "化学报告厅 · 二层连廊";
const enterHint = "二层连廊 · 前方止步，返回请走报告厅长梯";
const endHint = "连廊尽头 · 请转身沿连廊返回报告厅长梯";
const local = ({ x, z }: { x: number; z: number }) => hallLocal(x, z);

function district() {
  const game = new Game();
  const campus = new Campus(new Scene(), game, true);
  campus.sign = () => {};
  campus.place(hallFrame.x, hallFrame.z, hallFrame.yaw);
  campus.base = 0;
  chemistryStairs(campus, hallStairs);
  chemistryLink(campus);
  return game;
}

function saveAtEnd(game: Game, view = savedWallView, roomView = true) {
  return {
    ...game.snapshot(),
    player: archived,
    driving: false,
    roomView: roomView ? (true as const) : undefined,
    walkLevel: 2 as const,
    view,
    pitch: savedPitch,
  };
}

function walk(game: Game, keepWalking: () => boolean, frames: number) {
  for (let i = 0; i < frames && keepWalking(); i++) game.tick(dt, 0, 1, false, false);
  expect(keepWalking()).toBe(false);
}

test("the platform warns before entry and the end points back along the same level", () => {
  const game = district();
  expect(game.walkTo(hallPoint(0, center), linkForward)).toBe(true);
  expect(chemistryLinkStatus(game)).toBeUndefined();
  walk(game, () => local(game.player).u < 9.65, 200);
  expect(game.footSupport?.floor).toBe(0);
  expect(chemistryLinkStatus(game)).toEqual({ name: linkName, hint: enterHint });
  walk(game, () => local(game.player).u < 24, 400);
  expect(game.footSupport?.floor).toBe(2);
  expect(chemistryLinkStatus(game)).toEqual({ name: linkName, hint: enterHint });
  walk(game, () => local(game.player).u < linkTurnU, 400);
  const end = chemistryLinkStatus(game);
  expect(end?.hint).toBe(endHint);
  expect(end?.returnPoint).toBeDefined();
  expect(local(end!.returnPoint!).v).toBeCloseTo(center, 6);
  expect(local(end!.returnPoint!).u).toBeLessThan(hallFrame.width / 2);
});

test("the saved portrait walking eye reopens facing the way out and can return to ground", () => {
  const game = district();
  const saved = saveAtEnd(game);
  game.restore(saved);
  expect(game.player).toEqual(archived);
  expect(game.roomView).toBe(true);
  expect(game.footSupport?.floor).toBe(2);
  expect(game.height).toBeCloseTo(hallFrame.top, 6);
  expect(chemistryLinkStatus(game)?.hint).toBe(endHint);
  expect(Math.cos(game.view - linkForward)).toBeLessThan(-0.999);
  expect(chemistryLinkRecovery(game)).toBeUndefined();
  const camera = new PerspectiveCamera(61, 390 / 844, 0.19, 2400);
  follow(game, camera, chaseState({ matches: false }), dt);
  expect(local(camera.position).u).toBeCloseTo(local(archived).u, 6);
  expect(camera.getWorldDirection(new Vector3()).z).toBeGreaterThan(0.95);
  walk(game, () => local(game.player).u > 0.3, 800);
  expect(chemistryLinkStatus(game)).toBeUndefined();
  game.view = Math.PI - hallFrame.yaw;
  walk(game, () => local(game.player).v < hallStairs.foot + 0.4, 350);
  expect(game.height).toBeLessThan(hallFrame.top - 3);
  expect(game.footSupport).toBeUndefined();
});

test("the end uses its saved walk surface before the stair toe survey is available", () => {
  const game = district();
  const saved = saveAtEnd(game);
  const top = hallFrame.top;
  const toe = hallPoint(0, hallStairs.foot);
  const stride = grid.cols + 1;
  const k =
    Math.floor((toe.z - grid.z) / grid.step) * stride + Math.floor((toe.x - grid.x) / grid.step);
  const samples = [k, k + 1, k + stride, k + stride + 1];
  const heights = samples.map((i) => gridHeights[i]!);
  try {
    for (const i of samples) gridHeights[i] = 0;
    expect(hallFrame.top).toBeLessThan(top - 3);
    game.restore(saved);
    expect(game.player).toEqual(archived);
    expect(game.footSupport?.y).toBeCloseTo(top, 6);
    expect(chemistryLinkStatus(game)?.hint).toBe(endHint);
    expect(Math.cos(game.view - linkForward)).toBeLessThan(-0.999);
  } finally {
    samples.forEach((i, index) => (gridHeights[i] = heights[index]!));
  }
});

test("the live walking eye clears the end without turning the player or holding manual look", () => {
  const game = district();
  game.restore(saveAtEnd(game, linkForward + Math.PI));
  const origin = { ...game.player };
  for (const aspect of [390 / 844, 1360 / 800]) {
    const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    game.view = savedWallView;
    follow(game, camera, chase, dt);
    expect(game.view).toBe(savedWallView);
    expect(game.pitch).toBe(savedPitch);
    expect(game.player).toEqual(origin);
    expect(game.closeCamera).toBe(true);
    expect(linkGuardU - local(camera.position).u).toBeGreaterThan(3.5);
    camera.updateMatrixWorld();
    for (const side of [-1, 1]) {
      const { x, z } = hallPoint(
        linkReturnSign.u - linkSignDepth / 2 - 0.012,
        center + (side * (linkReturnSign.width - 0.08)) / 2,
      );
      for (const line of linkReturnSign.lines) {
        const y = hallFrame.top + linkReturnSign.y + line.y;
        const sign = new Vector3(x, y, z).project(camera);
        expect(Math.abs(sign.x)).toBeLessThan(1);
        expect(Math.abs(sign.y)).toBeLessThan(1);
      }
    }
    expect(game.walks?.camera(camera.position.x, camera.position.z, camera.position.y)).toBe(false);
    expect(camera.getWorldDirection(new Vector3()).x).toBeCloseTo(Math.sin(savedWallView), 2);
    let previous = camera.position.clone();
    for (let degree = 1; degree <= 95; degree++) {
      game.view = savedWallView + (degree * Math.PI) / 180;
      follow(game, camera, chase, dt);
      expect(camera.position.distanceTo(previous)).toBeLessThan(0.2);
      previous = camera.position.clone();
    }
    expect(local(camera.position).u).toBeCloseTo(local(archived).u, 6);
    expect(chemistryLinkEye(game, game.footSupport)).toBeUndefined();
  }
});

test("ground, side-facing saves, and third person keep their existing controls", () => {
  const game = district();
  const side = linkForward + Math.PI / 2;
  game.restore(saveAtEnd(game, side));
  expect(game.view).toBe(side);
  expect(game.pitch).toBe(savedPitch);
  game.restore(saveAtEnd(game, savedWallView, false));
  expect(game.view).toBe(savedWallView);
  expect(chemistryLinkEye(game, game.footSupport)).toBeUndefined();
  expect(chemistryLinkStatus(game)?.hint).toBe(endHint);
  expect(game.walkTo(hallPoint(24, center), linkForward)).toBe(true);
  game.roomView = true;
  expect(game.footSupport).toBeUndefined();
  expect(chemistryLinkStatus(game)).toBeUndefined();
  expect(chemistryLinkRecovery(game)).toBeUndefined();
  expect(chemistryLinkEye(game, game.footSupport)).toBeUndefined();
  expect(game.walkTo({ x: -1041.59, z: -456.97 }, linkForward)).toBe(true);
  expect(chemistryLinkStatus(game)).toBeUndefined();
});
