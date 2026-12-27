import { Vector3, type Camera, type Scene } from "three";
import type { Game } from "./game";
import { createHoopsBall, hoopsHand } from "./hoops-ball";
import {
  ballGravity,
  createHoopsBallPhysics,
  hoopClearance,
  pickupRange,
  shotVelocity,
  yanwuHoop,
  type BallPoint,
} from "./hoops-physics";
import "./shootaround.css";

const defaultPower = 62;
type Player = Pick<
  Game,
  "player" | "view" | "pitch" | "height" | "walkingOnGround" | "relocations"
>;
type Options = { wake?: () => void; hand?: (out: Vector3) => Vector3 | undefined };

export function hoopAim(origin: BallPoint, velocity: BallPoint, rimY: number, out: Vector3) {
  const discriminant = velocity.y ** 2 - 2 * ballGravity * (rimY - origin.y);
  const time = (velocity.y + Math.sqrt(Math.max(0, discriminant))) / ballGravity;
  return out.set(
    origin.x + velocity.x * time,
    origin.y + velocity.y * time - (ballGravity * time ** 2) / 2,
    origin.z + velocity.z * time,
  );
}

export function shootaroundPractice(player: Player, hand?: Options["hand"]) {
  const hoop = yanwuHoop;
  const ball = createHoopsBallPhysics(hoop);
  const release = new Vector3();
  let available = false;
  let participating = false;
  let relocations = player.relocations;
  let result = "";

  function reset() {
    if (ball.state !== "ready") ball.place();
    participating = false;
    result = "";
  }

  function leave() {
    available = false;
    reset();
  }

  function present(enabled: boolean) {
    const { x, z } = player.player;
    return enabled && player.walkingOnGround && hoop.inside(x, z);
  }

  function heldPosition() {
    const held = hand?.(release) ?? hoopsHand(player.player, player.height, release);
    const { x, z } = player.player;
    return hoop.inside(held.x, held.z) ? held : release.set(x, held.y, z);
  }

  function update(dt: number, enabled: boolean) {
    if (player.relocations !== relocations) {
      relocations = player.relocations;
      leave();
    }
    if (!present(enabled)) {
      leave();
      return;
    }
    available = true;
    if (ball.state === "flying") {
      const event = ball.step(dt);
      if (event.made) result = "投进了";
      if (event.out && !result) result = "球出界了";
      if (event.rested && !result) result = "未投进";
    }
  }

  function act(power: number) {
    if (!available || !present(true)) return false;
    if (ball.state === "held") {
      const origin = heldPosition();
      const aimed = shotVelocity(player.view, player.pitch, power);
      return ball.throwBall(origin, aimed);
    }
    if (ball.pickup(player.player.x, player.player.z)) {
      result = "";
      participating = true;
      return true;
    }
    return false;
  }

  function retry() {
    if (!available || !present(true) || (ball.state !== "resting" && ball.state !== "out"))
      return false;
    ball.place();
    result = "篮球已放回拾球点";
    return true;
  }

  return {
    hoop,
    ball,
    get available() {
      return available;
    },
    get active() {
      return participating;
    },
    get animated() {
      return available && ball.state === "flying";
    },
    get result() {
      return result;
    },
    get pickupDistance() {
      return Math.hypot(ball.position.x - player.player.x, ball.position.z - player.player.z);
    },
    heldPosition,
    update,
    act,
    retry,
    reset,
    leave,
  };
}

export function createShootaround(scene: Scene, camera: Camera, game: Game, options: Options = {}) {
  const practice = shootaroundPractice(game, options.hand);
  const visual = createHoopsBall(scene);
  const hud = document.getElementById("hud")!;
  const panel = document.createElement("section");
  panel.className = "shootaround";
  panel.setAttribute("aria-label", "演武球场投篮练习");
  panel.hidden = true;
  panel.innerHTML = `
    <p class="shootaround-message" role="status"></p>
    <label class="shootaround-power" hidden>力度 <input aria-label="投篮力度" type="range" min="0" max="100" step="0.5" value="${defaultPower}"></label>
    <div class="shootaround-actions">
      <button type="button" class="shootaround-main" aria-keyshortcuts="Q">拿球 <kbd aria-hidden="true">Q</kbd></button>
      <button type="button" class="shootaround-retry" hidden>再来一球</button>
      <button type="button" class="shootaround-exit" aria-keyshortcuts="Shift+Q" hidden>结束练习</button>
    </div>`;
  const marker = document.createElement("span");
  marker.className = "shootaround-marker";
  marker.setAttribute("aria-hidden", "true");
  marker.hidden = true;
  hud.append(panel, marker);
  const message = panel.querySelector<HTMLParagraphElement>("p")!;
  const power = panel.querySelector<HTMLInputElement>("input")!;
  const meter = panel.querySelector<HTMLLabelElement>("label")!;
  const main = panel.querySelector<HTMLButtonElement>(".shootaround-main")!;
  const retry = panel.querySelector<HTMLButtonElement>(".shootaround-retry")!;
  const exit = panel.querySelector<HTMLButtonElement>(".shootaround-exit")!;
  const shorthand = main.firstChild!;
  const projected = new Vector3();
  const cameraSpace = new Vector3();
  let enabled = false;

  function placeMarker(pickup = false, aimed = false) {
    camera.updateWorldMatrix(true, false);
    cameraSpace.copy(projected).applyMatrix4(camera.matrixWorldInverse);
    projected.project(camera);
    marker.hidden =
      cameraSpace.z >= 0 || Math.abs(projected.x) > 0.95 || Math.abs(projected.y) > 0.95;
    marker.classList.toggle("aligned", aimed);
    marker.classList.toggle("pickup", pickup);
    if (!marker.hidden) {
      marker.style.left = `${(projected.x + 1) * 50}%`;
      marker.style.top = `${(1 - projected.y) * 50}%`;
    }
  }

  function aim(position: BallPoint) {
    const shot = shotVelocity(game.view, game.pitch, power.valueAsNumber / 100);
    const rim = practice.hoop.rim;
    hoopAim(position, shot, rim.y, projected);
    const ready = Math.abs(projected.y - rim.y) < 0.01;
    const aimed = ready && Math.hypot(projected.x - rim.x, projected.z - rim.z) <= hoopClearance;
    placeMarker(false, aimed);
    return aimed ? "瞄点已对准篮筐" : ready ? "转动视角，让瞄点对准篮筐" : "加大力度或抬高视角";
  }

  function locate(position: BallPoint, distance: number) {
    projected.set(position.x, position.y + 0.35, position.z);
    placeMarker(true);
    const yaw = Math.atan2(position.x - game.player.x, game.player.z - position.z) - game.view;
    const angle = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const direction =
      Math.abs(angle) < 0.55
        ? "前方"
        : Math.abs(angle) > 2.36
          ? "后方"
          : angle < 0
            ? "左侧"
            : "右侧";
    return `篮球在${direction} · ${Math.max(1, Math.round(distance))} 米`;
  }

  function render() {
    const { ball } = practice;
    panel.hidden = !practice.available;
    if (panel.hidden) {
      marker.hidden = true;
      visual.hide();
      return;
    }
    const held = ball.state === "held";
    const loose = ball.state === "ready" || ball.state === "resting";
    const distance = loose ? practice.pickupDistance : 0;
    const position = held ? practice.heldPosition() : ball.position;
    if (ball.state === "out") visual.hide();
    else visual.show({ position, floor: ball.floor, rotation: held ? undefined : ball.rotation });
    if (!held) marker.hidden = true;
    const guidance = held
      ? aim(position)
      : loose && distance > pickupRange
        ? locate(position, distance)
        : loose
          ? "篮球在脚边"
          : "观察球的落点";
    const status = practice.result
      ? ball.state === "out"
        ? ball.made
          ? "投进了 · 球出界了"
          : practice.result
        : `${practice.result} · ${guidance}`
      : guidance;
    if (message.textContent !== status) message.textContent = status;
    meter.hidden = !held;
    main.hidden = !held && !loose;
    main.disabled = loose && distance > pickupRange;
    const action = held ? "投篮 " : "拿球 ";
    if (shorthand.textContent !== action) shorthand.textContent = action;
    retry.hidden = ball.state !== "resting" && ball.state !== "out";
    exit.hidden = !practice.active;
  }

  function canInteract() {
    return enabled && !document.hidden && !document.querySelector("dialog[open]");
  }
  function refresh() {
    render();
    options.wake?.();
  }
  function toggleBall() {
    if (!canInteract()) return;
    if (practice.act(power.valueAsNumber / 100)) refresh();
  }
  function reset() {
    practice.reset();
    power.valueAsNumber = defaultPower;
    refresh();
  }
  main.onclick = toggleBall;
  exit.onclick = reset;
  retry.onclick = () => {
    if (canInteract() && practice.retry()) refresh();
  };
  power.oninput = refresh;
  // Native range and button keys remain available without steering the actor.
  panel.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.stopPropagation();
  });
  function key(event: KeyboardEvent) {
    if (
      event.code !== "KeyQ" ||
      event.repeat ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !practice.available ||
      !canInteract()
    )
      return;
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("input, textarea, [contenteditable]")
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    if (event.shiftKey && practice.active) reset();
    else if (!event.shiftKey && !main.hidden && !main.disabled) toggleBall();
  }
  window.addEventListener("keydown", key, true);

  function leave() {
    enabled = false;
    practice.leave();
    power.valueAsNumber = defaultPower;
    render();
  }
  return {
    get animated() {
      return practice.animated;
    },
    update(dt: number, available: boolean) {
      enabled = available;
      const wasActive = practice.active;
      practice.update(dt, available);
      if (wasActive && !practice.active) power.valueAsNumber = defaultPower;
      render();
    },
    leave,
    dispose() {
      leave();
      window.removeEventListener("keydown", key, true);
      visual.dispose();
      panel.remove();
      marker.remove();
    },
  };
}
