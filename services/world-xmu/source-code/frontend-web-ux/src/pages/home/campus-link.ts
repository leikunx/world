import { CampusLink as BaseLink, type Signal } from "@libraries/xmu-multiplayer/client";
import type { Motion } from "@libraries/xmu-multiplayer/protocol";
import type { Game } from "./game";
export { priorities } from "@libraries/xmu-multiplayer/client";

const round = (n: number) => Math.round(n * 100) / 100;
export function locationOf(g: Game): Motion {
  const { x, z, yaw } = g.subject;
  return {
    x: round(x),
    z: round(z),
    y: round(g.height),
    yaw: round(yaw),
    speed: round(g.speed),
    mode: g.driving
      ? "car"
      : g.biking
        ? "bike"
        : g.boating
          ? "boat"
          : g.falling
            ? "chute"
            : g.flying
              ? "flight"
              : "foot",
    electric: g.carModel === "electric",
    avatar: g.character,
    skin: g.character === "changfeng" ? g.rewardFinish || g.mechSkin : g.outfit,
  };
}
export class CampusLink extends BaseLink {
  constructor(change: (message: Signal) => void) {
    super(change, "siming");
  }
  move(g: Game, now: number, force = false) {
    this.moveWhenDue(() => locationOf(g), now, force);
  }
}
