import {
  furongWaterCheckout,
  furongWaterPickup,
  furongWaterRestSeat,
  furongWaterShopFloor,
  insideFurongWaterShop,
} from "./furong-water-plan";
import type { Game, Point } from "./game";

export type FurongWaterPhase =
  | "idle"
  | "inspecting"
  | "picked"
  | "quoted"
  | "paid"
  | "resting"
  | "drinking"
  | "finished";

type Offer = { detail: string; label?: string };
const seat = furongWaterRestSeat;
const drinkSeconds = 1.45;

function distance(from: Point, to: Point) {
  return Math.hypot(from.x - to.x, from.z - to.z);
}

function reach(game: Game, to: Point, limit: number) {
  const from = game.player;
  const gap = distance(from, to);
  if (gap > limit) return false;
  const count = Math.max(1, Math.ceil(gap / 0.16));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    if (!game.clearFootstep(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t))
      return false;
  }
  return true;
}

export function createFurongWater(game: Game) {
  let phase: FurongWaterPhase = "idle";
  let elapsed = 0;
  let relocation = game.relocations;

  function chair() {
    return game.seated && game.player.x === seat.x && game.player.z === seat.z ? seat : undefined;
  }

  function insideShop() {
    const { x, z } = game.player;
    return (
      game.walkingOnGround &&
      !game.underground &&
      insideFurongWaterShop(x, z) &&
      game.footSupport?.floor === 1 &&
      Math.abs(game.height - furongWaterShopFloor) < 0.08
    );
  }

  function update(dt = 0) {
    if (relocation !== game.relocations) {
      phase = "idle";
      relocation = game.relocations;
    }
    if (phase === "inspecting" || phase === "picked" || phase === "quoted") {
      if (!insideShop()) phase = "idle";
    }
    if ((phase === "resting" || phase === "drinking") && !chair()) phase = "paid";
    if (phase === "drinking") {
      elapsed += Math.max(0, Math.min(dt, 0.1));
      if (elapsed >= drinkSeconds) phase = "finished";
    }
  }

  function offer(): Offer | undefined {
    if (chair()) {
      if (phase === "resting") return { detail: "芙蓉隧道 · 游戏歇脚凳", label: "喝水" };
      if (phase === "drinking") return { detail: "正在喝水" };
      if (phase === "finished") return { detail: "喝完水了" };
    }
    if (phase === "paid") {
      if (game.walkingOnGround && game.underground && distance(game.player, seat.approach) < 9)
        return {
          detail: "到右侧凳前歇脚",
          label: reach(game, seat.approach, 0.62) ? "坐下歇脚" : undefined,
        };
      if (insideShop())
        return { detail: "已模拟结账。带水从原门出去，到芙蓉隧道西口入洞约16米处歇脚。" };
      return;
    }
    if (!insideShop()) return;
    if (phase === "picked" || phase === "quoted") {
      const atCashier = reach(game, furongWaterCheckout, 0.78);
      if (phase === "quoted" && atCashier)
        return { detail: "收银员：这瓶水可以模拟结账。", label: "模拟结账" };
      return {
        detail: "手上是瓶装水。收银台在入口左侧。",
        label: atCashier ? "问收银员" : undefined,
      };
    }
    if (reach(game, furongWaterPickup, 0.85))
      return phase === "inspecting"
        ? { detail: "冷柜中层 · 瓶装水", label: "拿一瓶水" }
        : { detail: "芙蓉6超市 · 游戏模拟", label: "看冷柜" };
  }

  function interact() {
    update();
    if (!offer()?.label) return false;
    switch (phase) {
      case "idle":
      case "finished":
        phase = "inspecting";
        break;
      case "inspecting":
        phase = "picked";
        break;
      case "picked":
        phase = "quoted";
        break;
      case "quoted":
        phase = "paid";
        break;
      case "paid":
        game.occupy({ ...seat, yaw: -seat.yaw }, seat.yaw, 0.06);
        phase = "resting";
        break;
      case "resting":
        phase = "drinking";
        elapsed = 0;
        break;
    }
    return true;
  }

  function leave() {
    if (!chair()) return false;
    game.standUp();
    relocation = game.relocations;
    if (phase !== "finished") phase = "paid";
    return true;
  }

  return {
    get phase() {
      return phase;
    },
    get chair() {
      return chair();
    },
    get held() {
      return (
        (game.walkingOnGround || !!chair()) &&
        (phase === "picked" ||
          phase === "quoted" ||
          phase === "paid" ||
          phase === "resting" ||
          phase === "drinking")
      );
    },
    get drinkProgress() {
      return phase === "drinking" ? elapsed / drinkSeconds : undefined;
    },
    update,
    offer,
    interact,
    leave,
  };
}
