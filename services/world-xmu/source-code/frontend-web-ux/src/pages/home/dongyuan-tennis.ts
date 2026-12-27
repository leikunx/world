import { Mesh, MeshBasicMaterial, RingGeometry, type Scene } from "three";
import type { Game } from "./game";
import { dongyuanCourt, dongyuanLocal, dongyuanPoint } from "./dongyuan-court";
import {
  createRally,
  rallyApply,
  rallyFrame,
  rallyStep,
  rallyStrike,
  type RallyAim,
  type RallyFrame,
  type RallySide,
  type RallyState,
  type RallyStroke,
} from "./dongyuan-rally";
import { createDongyuanTennisView } from "./dongyuan-tennis-view";
import "./dongyuan-tennis.css";

export type TennisPairPort = {
  invite(): void;
  leave(): void;
  session(): { id: string; side: RallySide } | undefined;
  pending?(): boolean;
  error?(): string | undefined;
  send(stroke: RallyStroke): void;
  drain(): readonly unknown[];
};

type TennisPlayer = Pick<Game, "player" | "view" | "height" | "walkingOnGround" | "relocations">;
type CourtPoint = { x: number; z: number };
type Options = {
  wake?: () => void;
  pair?: TennisPairPort;
};

const court = dongyuanCourt;
const aims: readonly RallyAim[] = ["left", "center", "right"];
const stanceReach = 1.45;
const tennisReturnReach = 1.75;
const meeting = dongyuanLocal(court.meeting);
const reasons = { net: "球碰网了", out: "球出界了", miss: "球没接到" };

function nearCourt(player: TennisPlayer) {
  if (!player.walkingOnGround) return false;
  const { u, v } = dongyuanLocal(player.player);
  const playingArea = Math.abs(u) <= court.halfWidth + 1.6 && Math.abs(v) <= court.halfLength + 2.4;
  const lobby = Math.hypot(u - meeting.u, v - meeting.v) <= 2;
  return (playingArea || lobby) && Math.abs(player.height - court.floor(u, v)) < 0.65;
}

export function dongyuanTennisSession(player: TennisPlayer, pair?: TennisPairPort) {
  let game: RallyState | undefined;
  let available = false;
  let waiting = false;
  let side: RallySide = -1;
  let aim: RallyAim = "center";
  let sessionId: string | undefined;
  let ended: string | undefined;
  let relocations = player.relocations;

  function reset() {
    game = undefined;
    sessionId = undefined;
    waiting = false;
    aim = "center";
  }
  function leave() {
    if (waiting || sessionId) {
      ended = sessionId ?? pair?.session()?.id;
      pair?.leave();
    }
    reset();
  }
  function update(seconds: number, enabled: boolean) {
    available = enabled && nearCourt(player);
    if (player.relocations !== relocations || !available) {
      relocations = player.relocations;
      leave();
      return;
    }
    // The adapter exposes a session only once both visitors consent.
    const pairSession = pair?.session();
    if (sessionId && pairSession?.id !== sessionId) reset();
    if (pairSession && pairSession.id !== ended && pairSession.id !== sessionId) {
      sessionId = pairSession.id;
      side = pairSession.side;
      waiting = false;
      aim = "center";
      game = createRally("pair");
    }
    if (waiting && !pairSession && pair?.pending?.() === false) waiting = false;
    if (!game) return;
    if (sessionId && pair) {
      for (const stroke of pair.drain()) {
        if (stroke && typeof stroke === "object" && "side" in stroke && stroke.side === -side)
          game = rallyApply(game, stroke, court);
      }
    }
    game = rallyStep(game, Math.min(0.12, seconds), court);
  }
  function practice() {
    if (!available || !nearCourt(player) || game || waiting) return false;
    side = dongyuanLocal(player.player).v <= 0 ? -1 : 1;
    game = createRally("practice", side);
    return true;
  }
  function invite() {
    if (!available || !nearCourt(player) || game || waiting || !pair) return false;
    waiting = true;
    pair.invite();
    return true;
  }
  function frame() {
    return game ? rallyFrame(game, court) : undefined;
  }
  function stance(ball: RallyFrame) {
    const target = ball.phase === "flight" ? ball.receiver : ball.serving;
    if (!target || target.side !== side) return;
    return dongyuanPoint(target.u, target.v);
  }
  function inReach(point: CourtPoint, reach = stanceReach) {
    return Math.hypot(point.x - player.player.x, point.z - player.player.z) <= reach;
  }
  function ballInReach(ball: RallyFrame) {
    return inReach(dongyuanPoint(ball.ball.u, ball.ball.v), tennisReturnReach);
  }
  function strike() {
    if (!game || !available || !nearCourt(player)) return false;
    const ball = rallyFrame(game, court);
    const target = stance(ball);
    if (!target || !inReach(target) || (ball.timing === "swing" && !ballInReach(ball)))
      return false;
    const next = rallyStrike(game, side, aim, court);
    if (!next.stroke) return false;
    game = next.state;
    if (sessionId) pair?.send(next.stroke);
    return true;
  }
  return {
    get available() {
      return available;
    },
    get waiting() {
      return waiting;
    },
    get mode() {
      return game?.mode;
    },
    get side() {
      return side;
    },
    get aim() {
      return aim;
    },
    choose(value: RallyAim) {
      aim = value;
    },
    update,
    frame,
    stance,
    inReach,
    ballInReach,
    strike,
    practice,
    invite,
    leave,
  };
}

function walkHint(game: TennisPlayer, target: CourtPoint) {
  const dx = target.x - game.player.x;
  const dz = target.z - game.player.z;
  const bearing = Math.atan2(dx, -dz) - game.view;
  const angle = Math.atan2(Math.sin(bearing), Math.cos(bearing));
  const direction =
    Math.abs(angle) < 0.65 ? "前方" : Math.abs(angle) > 2.35 ? "后方" : angle < 0 ? "左侧" : "右侧";
  return `${direction} ${Math.max(1, Math.round(Math.hypot(dx, dz)))} 米`;
}

function playHint(
  game: TennisPlayer,
  ball: RallyFrame,
  target: CourtPoint | undefined,
  ready: boolean,
  swing: boolean,
) {
  if (!target) return ball.phase === "flight" ? "看球落点" : "对方发球";
  if (!ready) {
    const place = ball.phase === "flight" ? "接球点" : "发球点";
    return `${place} · ${walkHint(game, target)}`;
  }
  if (ball.timing === "serve") return "面向球网发球";
  if (ball.timing === "swing") {
    if (!swing) return "向接球点再靠近";
    return ball.window?.sweet ? "现在挥拍" : "挥拍接球";
  }
  return ball.phase === "point" ? "准备发球" : "等球弹起";
}

export function createDongyuanTennis(scene: Scene, game: Game, options: Options = {}) {
  const session = dongyuanTennisSession(game, options.pair);
  const panel = document.createElement("section");
  panel.className = "dongyuan-tennis";
  panel.setAttribute("aria-label", "东苑网球场");
  panel.hidden = true;
  panel.innerHTML = `
    <p role="status"></p>
    <p class="dongyuan-tennis-score" hidden></p>
    <progress class="dongyuan-tennis-window" aria-label="接球时机" max="1" value="0" hidden></progress>
    <div class="dongyuan-tennis-controls">
      <div role="group" aria-label="回球落点" class="dongyuan-tennis-aim" hidden>
        <button type="button" data-aim="left" aria-label="左侧落点" aria-keyshortcuts="1">左</button>
        <button type="button" data-aim="center" aria-label="中路落点" aria-keyshortcuts="2">直</button>
        <button type="button" data-aim="right" aria-label="右侧落点" aria-keyshortcuts="3">右</button>
      </div>
      <div class="dongyuan-tennis-actions">
        <button type="button" data-tennis="practice">单人练习</button>
        <button type="button" data-tennis="pair">双人约球</button>
        <button type="button" data-tennis="strike" aria-keyshortcuts="Q" hidden><span>发球</span> <kbd aria-hidden="true">Q</kbd></button>
        <button type="button" data-tennis="exit" aria-keyshortcuts="Shift+Q" hidden>结束</button>
      </div>
    </div>`;
  document.getElementById("hud")!.append(panel);
  const status = panel.querySelector<HTMLParagraphElement>("[role=status]")!;
  const score = panel.querySelector<HTMLParagraphElement>(".dongyuan-tennis-score")!;
  const meter = panel.querySelector<HTMLElement>(".dongyuan-tennis-aim")!;
  const timing = panel.querySelector<HTMLProgressElement>("progress")!;
  const action = (id: string) => panel.querySelector<HTMLButtonElement>(`[data-tennis=${id}]`)!;
  const practice = action("practice");
  const pair = action("pair");
  const strike = action("strike");
  const exit = action("exit");
  const strikeLabel = strike.querySelector("span")!;
  const hints = [...meter.querySelectorAll<HTMLButtonElement>("button")];
  pair.hidden = !options.pair;
  let view: ReturnType<typeof createDongyuanTennisView> | undefined;
  let viewMode: RallyState["mode"] | undefined;
  let frame: RallyFrame | undefined;
  let localSwing = false;
  const marker = new Mesh(
    new RingGeometry(0.47, 0.57, 28).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0xffd471, depthWrite: false }),
  );
  marker.visible = false;
  scene.add(marker);

  function render(ball: RallyFrame | undefined, dt: number) {
    frame = ball;
    panel.hidden = !session.available;
    marker.visible = false;
    localSwing = false;
    if (view && (!ball || viewMode !== session.mode)) {
      view.dispose();
      view = undefined;
    }
    if (ball) {
      view ??= createDongyuanTennisView(scene, { point: dongyuanPoint, floor: court.floor });
      viewMode = session.mode;
      localSwing = view.update(ball, dt, session.side, { ...game.player, y: game.height });
    }
    if (panel.hidden) return;
    practice.hidden = !!ball || session.waiting;
    pair.hidden = !options.pair || !!ball || session.waiting;
    strike.hidden = meter.hidden = score.hidden = !ball;
    timing.hidden = true;
    exit.hidden = !ball && !session.waiting;
    let message = session.waiting
      ? "等待同场球友加入"
      : options.pair?.error?.() || "西侧北排网球场";
    if (ball) {
      const target = session.stance(ball);
      const ready = !!target && session.inReach(target);
      if (target) {
        const { u, v } = dongyuanLocal(target);
        marker.position.set(target.x, court.floor(u, v) + 0.09, target.z);
        marker.material.color.setHex(ready ? 0xc2ffbe : 0xffd471);
        marker.visible = true;
      }
      const serving = ball.timing === "serve";
      const swing = ball.timing === "swing" && session.ballInReach(ball);
      const sweet = swing && ready && !!ball.window?.sweet;
      if (target && ball.window) {
        timing.hidden = false;
        timing.value = ball.window.progress;
      }
      strike.disabled = !ready || (!serving && !swing);
      const label = ball.phase === "flight" ? "挥拍" : "发球";
      if (strikeLabel.textContent !== label) strikeLabel.textContent = label;
      strike.classList.toggle("sweet", sweet);
      const statistic =
        session.mode === "practice"
          ? `连击 ${ball.hits} · 最高 ${ball.best}`
          : `你 ${ball.score[session.side]} : ${ball.score[session.side === 1 ? -1 : 1]} 对方`;
      if (score.textContent !== statistic) score.textContent = statistic;
      for (const button of hints)
        button.setAttribute("aria-pressed", String(button.dataset.aim === session.aim));
      const next = playHint(game, ball, target, ready, swing);
      message =
        ball.phase === "point" && ball.lastPoint
          ? `${reasons[ball.lastPoint.reason]} · ${next}`
          : next;
    }
    if (status.textContent !== message) status.textContent = message;
  }
  function usable() {
    return session.available && !document.hidden && !document.querySelector("dialog[open]");
  }
  function changed() {
    render(session.frame(), 0);
    options.wake?.();
  }
  function finish() {
    session.leave();
    changed();
  }
  practice.onclick = () => {
    if (usable() && session.practice()) changed();
  };
  pair.onclick = () => {
    if (usable() && session.invite()) changed();
  };
  strike.onclick = () => {
    if (usable() && session.strike()) changed();
  };
  exit.onclick = finish;
  for (const button of hints) {
    button.onclick = () => {
      if (!usable()) return;
      session.choose(button.dataset.aim as RallyAim);
      changed();
    };
  }
  function key(event: KeyboardEvent) {
    if (!usable() || (!frame && !session.waiting) || event.altKey || event.ctrlKey || event.metaKey)
      return;
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("input, textarea, [contenteditable]")
    )
      return;
    const aim = /^Digit[1-3]$/.test(event.code) ? aims[Number(event.code.at(-1)) - 1] : undefined;
    if (event.code !== "KeyQ" && !aim) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    if (event.code === "KeyQ") {
      if (event.shiftKey) finish();
      else if (session.strike()) changed();
    } else if (aim) {
      session.choose(aim);
      changed();
    }
  }
  panel.addEventListener("keydown", (e) => {
    if (e.code === "Space") e.stopPropagation();
  });
  window.addEventListener("keydown", key, true);
  function leave() {
    session.update(0, false);
    render(undefined, 0);
  }
  return {
    update(seconds: number, available: boolean) {
      session.update(seconds, available);
      render(session.frame(), seconds);
    },
    get active() {
      return !!frame || session.waiting;
    },
    get animated() {
      return frame?.phase === "flight" || (frame?.phase === "point" && frame.timing === "waiting");
    },
    get localAthlete() {
      return view !== undefined;
    },
    get localSwing() {
      return localSwing;
    },
    get frame() {
      return frame;
    },
    leave,
    dispose() {
      leave();
      marker.removeFromParent();
      marker.geometry.dispose();
      marker.material.dispose();
      window.removeEventListener("keydown", key, true);
      panel.remove();
    },
  };
}
