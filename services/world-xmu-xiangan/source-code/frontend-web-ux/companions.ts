import { disposeModel, riderCostume, type Dress } from "@libraries/xmu-multiplayer/actors";
import { loadPlayer } from "./traveler";

export const dress: Dress = async (p) => {
  if (p.mode === "car") {
    const cart = (await import("./cart")).campusCart();
    let spin = 0;
    return {
      model: cart.root,
      animate(peer, dt) {
        spin -= (peer.speed * dt) / 0.325;
        cart.update(spin, 0);
      },
      dispose: () => disposeModel(cart.root),
    };
  }
  const [body, bike] = await Promise.all([
    loadPlayer(p.skin === 3 ? "egret" : "lanyu"),
    p.mode === "bike"
      ? import("@libraries/xmu-traveler/bicycle").then((m) => m.bicycle())
      : undefined,
  ]);
  return riderCostume(body, bike);
};
