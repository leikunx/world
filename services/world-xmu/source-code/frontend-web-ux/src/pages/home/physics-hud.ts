import type { Scene } from "three";
import type { Game } from "./game";
import type { Input } from "./hud";
import { physicsRoom, physicsSeat } from "./physics-seat-plan";
import { createPhysicsSeating } from "./physics-seat";
import { physicsInviteText } from "./physics-share";
import { seatedEye } from "./qinye-camera";
import "./physics-hud.css";

const { pupil, floorY, player, board } = physicsSeat;

export function createPhysicsHud(game: Game, input: Input, scene: Scene, wake: () => void) {
  const seating = createPhysicsSeating(game);
  const panel = document.createElement("div");
  const hud = document.getElementById("hud")!;
  panel.id = "physicsVisit";
  panel.hidden = true;
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "203 教室窗边座位");

  function control(id: string, label: string, handler: () => void, shortcut?: string) {
    const button = document.createElement("button");
    button.type = "button";
    button.id = "physics" + id;
    button.textContent = label;
    if (shortcut) button.setAttribute("aria-keyshortcuts", shortcut);
    button.onclick = handler;
    panel.append(button);
    return button;
  }
  const route = control("Route", "找窗边座位", () => {
    if (!here || game.seated) return;
    input.followPoint(
      {
        name: "203 窗边座位",
        key: "teaching-203-window",
        floor: physicsRoom.floor,
        x: player.stand.x,
        z: player.stand.z,
        entrance: player.book,
        arrivalHint: "靠窗坐下，翻开第一排的练习册。",
      },
      false,
    );
    input.notify("向窗边座位出发 · 跟随指引走到桌边");
    wake();
  });
  const sit = control("Sit", "靠窗坐下", () => interact(), "E");
  const read = control("Book", "看向练习册", () => void book(), "H");
  const boardButton = control("Board", "看向黑板", () => look(board));
  const windowButton = control("Window", "看窗外", () => look(physicsSeat.window));
  const peer = control("Peer", "看同桌", () =>
    look({
      x: (pupil.book.x + pupil.seat.x) / 2,
      z: (pupil.book.z + pupil.seat.z) / 2,
      y: floorY + 1.04,
    }),
  );
  const invite = control("Invite", "邀请同学", () => {
    document.getElementById("onlineOpen")?.click();
  });
  const stand = control("Stand", "起身", () => leave(), "E Escape");
  hud.append(panel);

  let here = false;
  let opening = false;
  let session = 0;
  let reader: Awaited<ReturnType<typeof import("./physics-reader").loadPhysicsReader>> | undefined;
  let retryAfter = 0;

  function requestReader() {
    if (reader || performance.now() < retryAfter) return;
    retryAfter = Infinity;
    void import("./physics-reader")
      .then(({ loadPhysicsReader }) =>
        loadPhysicsReader(scene, {
          x: pupil.seat.x,
          z: pupil.seat.z,
          y: floorY,
          seatY: pupil.seat.y,
          yaw: Math.PI - pupil.seat.yaw,
          book: { ...pupil.book, width: 0.27, depth: 0.205 },
        }),
      )
      .then((loaded) => {
        reader = loaded;
        wake();
      })
      .catch((error) => {
        retryAfter = performance.now() + 15000;
        console.warn("Classroom reader unavailable", error);
      });
  }

  const allowed = () => here && !document.hidden && !document.querySelector("dialog[open]");
  function refresh() {
    const occupied = !!seating.chair();
    const ready = here && !occupied && !!seating.available();
    const seeking = input.navigation?.following;
    const visible = here && (occupied || ready || !seeking);
    if (panel.hidden === visible) panel.hidden = !visible;
    if (hud.hasAttribute("data-physics-seat") !== occupied)
      hud.toggleAttribute("data-physics-seat", occupied);
    if (!visible) return;
    for (const b of [read, boardButton, windowButton, stand])
      if (b.hidden === occupied) b.hidden = !occupied;
    if (peer.hidden !== (!occupied || !reader)) peer.hidden = !occupied || !reader;
    if (invite.hidden !== occupied) invite.hidden = occupied;
    if (sit.hidden === ready) sit.hidden = !ready;
    if (route.hidden !== (occupied || ready)) route.hidden = occupied || ready;
    const label = opening ? "正在翻开…" : seating.canRead() ? "翻开练习册" : "看向练习册";
    if (read.textContent !== label) read.textContent = label;
  }

  function changed() {
    input.pauseVisit();
    if (input.navigation) input.navigation.following = false;
    session++;
    refresh();
    wake();
  }
  function leave() {
    if (!seating.leave()) return false;
    changed();
    return true;
  }
  function interact() {
    if (!allowed()) return false;
    if (seating.chair()) return leave();
    if (!seating.enter()) return false;
    changed();
    return true;
  }
  function look(at: typeof board) {
    if (!allowed() || !seating.chair()) return;
    const dx = at.x - game.player.x;
    const dz = at.z - game.player.z;
    game.view = Math.atan2(dx, -dz);
    game.pitch = Math.atan2(floorY + seatedEye - at.y, Math.hypot(dx, dz));
    game.manualView = 1.8;
    refresh();
    wake();
  }
  async function book() {
    if (!allowed() || !seating.chair() || opening) return;
    if (!seating.canRead()) return look(player.book);
    const ticket = session;
    input.pauseVisit();
    opening = true;
    refresh();
    try {
      const { openPhysicsExercise } = await import("./physics-exercise");
      if (ticket === session && allowed() && seating.canRead())
        openPhysicsExercise(read, () => {
          refresh();
          wake();
        });
    } catch (error) {
      if (ticket === session) input.notify("练习册暂时未能打开，请重试");
      console.warn("Physics exercise unavailable", error);
    } finally {
      opening = false;
      refresh();
    }
  }

  function key(e: KeyboardEvent) {
    if (!seating.chair() || !allowed()) return false;
    if (!["Escape", "KeyE", "KeyH"].includes(e.code)) return false;
    e.preventDefault();
    if (!e.repeat) {
      if (e.code === "KeyH") void book();
      else leave();
    }
    return true;
  }
  function update(dt: number, available: boolean) {
    const { x, z } = game.player;
    const inside =
      available &&
      Math.abs(x - player.stand.x) < 12 &&
      Math.abs(z - player.stand.z) < 13 &&
      (game.walkingOnGround || !!seating.chair()) &&
      !!physicsInviteText(game);
    if (!inside && !here) return;
    here = inside;
    if (!here) leave();
    else requestReader();
    reader?.update(dt, here);
    refresh();
  }
  return {
    interact,
    key,
    leave,
    update,
    invitation: () => physicsInviteText(game),
    get occupied() {
      return !!seating.chair();
    },
    get animated() {
      return here && !!reader;
    },
  };
}
