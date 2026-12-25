import { riderCostume, type Dress } from "@libraries/xmu-multiplayer/actors";
import { loadSuit } from "./traveller";

export const dress: Dress = async (p) => {
  const [body, bike] = await Promise.all([
    loadSuit(p.skin === 3 ? "egret" : "lanyu"),
    p.mode === "bike" ? import("./bicycle").then((m) => m.bicycle()) : undefined,
  ]);
  return riderCostume(body, bike);
};
