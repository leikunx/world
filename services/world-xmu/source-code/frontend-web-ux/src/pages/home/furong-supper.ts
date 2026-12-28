import { Mesh, MeshBasicMaterial, RingGeometry, type Scene } from "three";
import { createFurongSupperSession } from "./furong-supper-plan";
import {
  createFurongSupperSeating,
  furongSupperChair,
  furongSupperSpot,
} from "./furong-supper-seat";
import { createFurongTray } from "./furong-tray";
import type { Game } from "./game";
import "./furong-supper.css";

export { furongSupperSpot } from "./furong-supper-seat";

const labels = {
  menu: "看菜单",
  collect: "取餐",
  sit: "坐下",
  eat: "用餐",
  stand: "起身",
} as const;
const directions = {
  idle: "一楼大众菜 · 游戏模拟夜宵",
  ordered: "到同一窗口右侧取餐",
  carrying: "已取餐 · 到餐桌旁的绿圈",
  seated: "模拟夜宵 · 可用餐或取景",
  eating: "用餐中",
  finished: "用餐结束",
} as const;

type Options = {
  scene?: Pick<Scene, "add">;
  pause: () => void;
  wake: () => void;
  takePhoto: () => void;
};

export function createFurongSupper(game: Game, options: Options) {
  const seating = createFurongSupperSeating(game);
  const session = createFurongSupperSession();
  const panel = document.createElement("div");
  panel.id = "furongSupper";
  panel.hidden = true;
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "芙蓉餐厅一楼夜宵");
  panel.innerHTML = `
    <span id="furongSupperStatus" role="status"></span>
    <button id="furongSupperAction" type="button" aria-keyshortcuts="E"></button>
    <button id="furongSupperPhoto" type="button" aria-keyshortcuts="P">餐桌取景</button>
    <button id="furongSupperStand" type="button">起身</button>`;
  document.getElementById("hud")!.append(panel);
  const status = panel.querySelector<HTMLSpanElement>("#furongSupperStatus")!;
  const action = panel.querySelector<HTMLButtonElement>("#furongSupperAction")!;
  const photo = panel.querySelector<HTMLButtonElement>("#furongSupperPhoto")!;
  const stand = panel.querySelector<HTMLButtonElement>("#furongSupperStand")!;
  const menu = document.createElement("dialog");
  menu.id = "furongSupperMenu";
  menu.setAttribute("aria-labelledby", "furongSupperTitle");
  menu.innerHTML = `
    <form>
      <h2 id="furongSupperTitle">芙蓉餐厅 · 游戏模拟夜宵</h2>
      <p class="furong-supper-item">一份大众菜</p>
      <p>游戏中可随时体验，无需付款。现实菜单和供餐时间待核。</p>
      <div class="furong-supper-buttons">
        <button id="furongSupperCancel" type="button">返回</button>
        <button id="furongSupperOrder" type="submit">点餐</button>
      </div>
    </form>`;
  document.body.append(menu);
  const form = menu.querySelector("form")!;
  let enabled = false;
  let progress: number | undefined;
  let tray: ReturnType<typeof createFurongTray> | undefined;
  let marker: Mesh | undefined;

  function refresh(available: boolean, now = performance.now()) {
    enabled = available;
    const chair = seating.chair();
    const spot = chair ? undefined : furongSupperSpot(game);
    if (!chair && !spot) {
      session.reset();
      if (menu.open) menu.close();
    } else if (!chair) session.stand();
    progress = session.advance(now);
    const { phase } = session;
    const offered = session.offer(spot, !!chair);
    const next = offered === "sit" && !seating.available(spot) ? undefined : offered;
    panel.hidden = !enabled || (!next && !chair && phase === "idle");
    const detail =
      phase === "finished" && !chair && !next ? "用餐结束 · 沿原路回一楼入口" : directions[phase];
    if (status.textContent !== detail) status.textContent = detail;
    action.hidden = !next;
    const label = next ? labels[next] : "";
    if (action.textContent !== label) action.textContent = label;
    photo.hidden = !chair;
    stand.hidden = !chair || next === "stand";

    const { scene } = options;
    if (!scene) return;
    const carrying = enabled && phase === "carrying";
    const dining = enabled && !!chair;
    if (carrying && !marker) {
      marker = new Mesh(
        new RingGeometry(0.23, 0.33, 24).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ color: "#78e4a8", toneMapped: false }),
      );
      const { approach, y } = furongSupperChair;
      marker.position.set(approach.x, y + 0.014, approach.z);
      scene.add(marker);
    }
    if (marker) marker.visible = carrying;
    if (!tray && (carrying || dining)) {
      tray = createFurongTray();
      scene.add(tray.mesh);
    }
    if (!tray) return;
    const { mesh } = tray;
    mesh.visible = carrying || dining;
    if (!mesh.visible) return;
    tray.portion(phase === "finished");
    if (chair) {
      mesh.position.set(chair.table.x, chair.table.y, chair.table.z);
      mesh.rotation.set(0, -chair.yaw, 0);
    } else {
      // The visible avatar aligns the tray to the hands later in this frame.
      // The fallback keeps it in the lower part of the first-person view.
      const eyeLevel = game.roomView || game.firstPerson || game.closeCamera;
      const yaw = eyeLevel ? game.view : game.player.yaw;
      const reach = eyeLevel ? 0.64 : 0.49;
      mesh.position.set(
        game.player.x + Math.sin(yaw) * reach,
        game.height + (eyeLevel ? 1.21 : 1.03),
        game.player.z - Math.cos(yaw) * reach,
      );
      mesh.rotation.set(0, -yaw, 0);
    }
  }

  function changed() {
    refresh(enabled);
    options.wake();
  }

  function leave() {
    if (!seating.leave()) return false;
    options.pause();
    session.stand();
    changed();
    return true;
  }

  function takePhoto() {
    const chair = seating.chair();
    if (!chair || !enabled || document.hidden || document.querySelector("dialog[open]"))
      return false;
    options.pause();
    game.view = Math.atan2(chair.table.x - chair.x, chair.z - chair.table.z);
    game.pitch = 0.475;
    game.roomView = true;
    options.takePhoto();
    options.wake();
    return true;
  }

  function interact() {
    if (!enabled || document.hidden || document.querySelector("dialog[open]")) return false;
    const chair = seating.chair();
    const spot = chair ? undefined : furongSupperSpot(game);
    const next = session.offer(spot, !!chair);
    if (!next) return false;
    if (next === "stand") return leave();
    options.pause();
    switch (next) {
      case "menu":
        menu.showModal();
        break;
      case "collect":
        session.collect(spot);
        break;
      case "sit":
        if (!seating.enter(spot)) return false;
        session.sit(spot);
        break;
      case "eat":
        session.eat(performance.now());
    }
    changed();
    return true;
  }

  form.onsubmit = (event) => {
    event.preventDefault();
    if (menu.open && session.order(furongSupperSpot(game))) menu.close();
  };
  menu.querySelector<HTMLButtonElement>("#furongSupperCancel")!.onclick = () => menu.close();
  menu.addEventListener("close", changed);
  action.onclick = interact;
  photo.onclick = takePhoto;
  stand.onclick = leave;
  return {
    get active() {
      return !!seating.chair();
    },
    get chair() {
      return seating.chair();
    },
    get phase() {
      return session.phase;
    },
    get eating() {
      return progress;
    },
    get heldTray() {
      return enabled && session.phase === "carrying" ? tray?.mesh : undefined;
    },
    get tableTray() {
      return enabled && seating.chair() ? tray?.mesh : undefined;
    },
    refresh,
    interact,
    leave,
    key(event: KeyboardEvent) {
      if (event.code === "Escape" && seating.chair()) {
        event.preventDefault();
        if (!event.repeat) leave();
        return true;
      }
      if (event.repeat) return false;
      if (!(event.code === "KeyE" && interact()) && !(event.code === "KeyP" && takePhoto()))
        return false;
      event.preventDefault();
      return true;
    },
    reset() {
      if (menu.open) menu.close();
      seating.leave();
      session.reset();
      refresh(false);
      options.wake();
    },
  };
}
