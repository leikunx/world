import { linkEntranceU, linkGuardU, linkTurnU } from "./chemistry-link-plan";
import {
  hallFrame,
  hallLinkEnd,
  hallLocal,
  hallName,
  hallPoint,
  hallStairs,
} from "./chemistry-plan";
import type { Game, Point } from "./game";
import type { Support } from "./walk-surfaces";

export const linkForward = Math.PI / 2 - hallFrame.yaw;

const name = `${hallName} · 二层连廊`;
const approach = { name, hint: "二层连廊 · 前方止步，返回请走报告厅长梯" };
const end = {
  name,
  hint: "连廊尽头 · 请转身沿连廊返回报告厅长梯",
  returnPoint: hallPoint(linkEntranceU - 2, hallStairs.landingFront / 2),
};

export function chemistryLinkFooting(player: Point, support: Support | undefined) {
  if (!support || support.deck.count) return;
  const { u, v } = hallLocal(player.x, player.z);
  if (v < -1e-6 || v > hallStairs.landingFront + 1e-6) return;
  const onLink = support.floor === 2 && u >= linkEntranceU - 1e-6 && u <= hallLinkEnd + 1e-6;
  // A cold save at the far end can have its deck before the stair toe's terrain.
  const atEntrance =
    support.floor === 0 &&
    u >= linkEntranceU - 3.4 &&
    u <= linkEntranceU &&
    Math.abs(support.y - hallFrame.top) <= 0.02;
  if (onLink || atEntrance) return { u, v };
}

export function chemistryLinkStatus(
  game: Pick<Game, "player" | "footSupport">,
  support = game.footSupport,
): { name: string; hint: string; returnPoint?: Point } | undefined {
  const location = chemistryLinkFooting(game.player, support);
  if (location) return location.u >= linkTurnU ? end : approach;
}

export function chemistryLinkRecovery(
  game: Pick<Game, "player" | "footSupport" | "roomView" | "view" | "pitch">,
) {
  if (!game.roomView || Math.abs(game.pitch) > 0.42) return;
  const support = game.footSupport;
  if (support?.floor !== 2) return;
  const location = chemistryLinkFooting(game.player, support);
  const facing = Math.cos(game.view - linkForward);
  if (!location || location.u < linkGuardU - 0.9 || facing < 0.76) return;
  // Only a newly loaded wall-facing save starts by showing the walk out.
  // Later drags can still inspect the end.
  const { x, z } = game.player;
  const target = end.returnPoint;
  return { yaw: Math.atan2(target.x - x, z - target.z), pitch: 0.04 };
}
