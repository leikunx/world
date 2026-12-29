import { activeAccount } from "./account-state";
import { CampusLink as BaseLink, type Signal } from "@libraries/xmu-multiplayer/client";
import type { Motion } from "@libraries/xmu-multiplayer/protocol";
import type { Game } from "./game";
import { carEditions } from "../../../../backend-service/save";
import { skinIndex } from "./outfits";
export { priorities } from "@libraries/xmu-multiplayer/client";

const round = (n: number) => Math.round(n * 100) / 100;
export function locationOf(g: Game): Motion {
  const { x, z, yaw } = g.subject;
  const avatar = g.character === "changfeng" ? "changfeng" : "lanyu";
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
    ...(g.paddle ? { paddle: g.paddle } : {}),
    electric: g.carModel === "electric",
    ...(g.driving && g.carModel !== "gt3" && g.carModel !== "electric"
      ? { edition: carEditions.indexOf(g.carModel) + 1 }
      : {}),
    avatar,
    ...(g.character === avatar ? {} : { character: g.character }),
    skin: skinIndex(g),
  };
}
export class CampusLink extends BaseLink {
  constructor(change: (message: Signal) => void) {
    super(change, "siming", undefined, true, activeAccount()?.context);
  }
  move(g: Game, now: number, force = false) {
    this.moveWhenDue(() => locationOf(g), now, force);
  }
}
