import { Mesh, MeshBasicMaterial, RingGeometry, type Scene } from "three";
import { distance, type Game, type Point } from "./game";
import type { HaiyunMealId } from "./haiyun-meal";
import { haiyunRoomAt, haiyunRoomDoorAt } from "./haiyun-rooms";
import {
  atHaiyunCounter,
  createHaiyunTable,
  haiyunChair,
  haiyunCounter,
  haiyunTrayPath,
} from "./haiyun-table";
import { addHaiyunOrderWindow, createHaiyunTray } from "./haiyun-tray";
import type { Input } from "./hud";
import { traceSteps } from "./walking-exit";
import "./haiyun-dining-hud.css";

type Stop = { point: Point; hint: string };
const seatRoute: Stop[] = [
  { point: haiyunTrayPath[1]!, hint: "已取餐 · 先走到西窗旁的过道" },
  { point: haiyunTrayPath[2]!, hint: "沿西窗过道走到下一张桌旁" },
  { point: haiyunChair.approach, hint: "从过道转到窗边空座" },
];
const orderRoute: Stop[] = [
  { point: { x: 1084.25, z: -344.15 }, hint: "沿右门进前厅横过道" },
  { point: { x: 1048.5, z: -344.15 }, hint: "沿前厅横过道向西走到窗边" },
  { point: haiyunTrayPath[2]!, hint: "在西窗边转进过道" },
  { point: haiyunTrayPath[1]!, hint: "沿西窗走到西侧柜台前" },
  { point: haiyunCounter, hint: "走到柜台前并面向「游戏点餐」牌" },
];

type Meal = {
  id: HaiyunMealId;
  tray: ReturnType<typeof createHaiyunTray>;
  phase: "carrying" | "seated" | "eating" | "finished";
};
const mealDuration = 1.65;

export function createHaiyunDining(game: Game, input: Input, scene: Scene, wake: () => void) {
  addHaiyunOrderWindow(scene);
  const seating = createHaiyunTable(game);
  const hud = document.getElementById("hud")!;
  const panel = document.createElement("div");
  panel.id = "haiyunDining";
  panel.hidden = true;
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "海韵一期餐厅一楼游戏点餐");
  panel.innerHTML = `
    <span id="haiyunDiningArrow" aria-hidden="true" hidden>↑</span>
    <span id="haiyunDiningStatus" role="status"></span>
    <button id="haiyunDiningAction" type="button" aria-keyshortcuts="E" hidden></button>
    <button id="haiyunDiningStand" type="button" aria-keyshortcuts="Escape" hidden>起身</button>
    <button id="haiyunDiningCancel" type="button" hidden>取消用餐</button>`;
  hud.append(panel);
  const arrow = panel.querySelector<HTMLSpanElement>("#haiyunDiningArrow")!;
  const status = panel.querySelector<HTMLSpanElement>("#haiyunDiningStatus")!;
  const action = panel.querySelector<HTMLButtonElement>("#haiyunDiningAction")!;
  const stand = panel.querySelector<HTMLButtonElement>("#haiyunDiningStand")!;
  const cancel = panel.querySelector<HTMLButtonElement>("#haiyunDiningCancel")!;
  const marker = new Mesh(
    new RingGeometry(0.22, 0.31, 24).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: "#f2d46c", toneMapped: false, depthWrite: false }),
  );
  marker.name = "Haiyun · dining route waypoint";
  marker.visible = false;
  scene.add(marker);

  let active = false;
  let meal: Meal | undefined;
  let elapsed = 0;
  let returnedTray = false;
  let menu: HTMLDialogElement | undefined;
  let opening = false;
  let generation = 0;
  let guide: { route: Stop[]; from: Point; stop?: Stop } | undefined;

  function inside() {
    const { x, z } = game.player;
    return (
      active &&
      (game.walkingOnGround || !!seating.chair()) &&
      !game.falling &&
      !game.underground &&
      haiyunRoomAt(x, z, game.height)?.id === "first-dining"
    );
  }

  function routeStop(route: Stop[]) {
    const { x, z } = game.player;
    if (guide?.route === route && distance(guide.from, game.player) < 0.32) return guide.stop;
    let stop: Stop | undefined;
    if (game.walks) {
      for (let index = route.length - 1; index >= 0; index--) {
        const candidate = route[index]!;
        if (traceSteps(game, game.player, candidate.point, true) === null) continue;
        stop = candidate;
        break;
      }
    }
    guide = { route, stop, from: { x, z } };
    return stop;
  }

  function updateTray() {
    if (!meal) return;
    const { mesh } = meal.tray;
    const chair = seating.chair();
    if (chair) {
      mesh.position.set(chair.table.x, chair.table.y, chair.table.z);
      mesh.rotation.set(0, -chair.yaw, 0);
      return;
    }
    // The avatar pose aligns the tray to the hands when that rig is visible.
    const eye = game.roomView || game.firstPerson || game.closeCamera;
    const yaw = eye ? game.view : game.player.yaw;
    const reach = eye ? 0.64 : 0.49;
    mesh.position.set(
      game.player.x + Math.sin(yaw) * reach,
      game.height + (eye ? 1.21 : 1.03),
      game.player.z - Math.cos(yaw) * reach,
    );
    mesh.rotation.set(0, -yaw, 0);
  }

  function refresh() {
    const local = inside();
    const chair = local ? seating.chair() : undefined;
    const { x, z } = game.player;
    const nearDoor =
      active && !local && game.walkingOnGround && !game.falling
        ? haiyunRoomDoorAt(x, z, game.height, 4)
        : undefined;
    const approach = nearDoor?.room.id === "first-dining" ? nearDoor : undefined;
    const readyToOrder = local && !meal && atHaiyunCounter(game);
    const readyToSit = local && meal?.phase === "carrying" && !!seating.available();
    const done = meal?.phase === "finished";
    let label = "";
    let detail = "";
    let point: Point | undefined;
    if (chair) {
      if (done) detail = "用餐完毕";
      else if (meal?.phase === "eating") detail = "用餐中…";
      else {
        detail = "窗边座位 · 托盘已放好";
        label = "用餐";
      }
    } else if (readyToOrder) {
      detail = "海韵一期 · 一楼窗口";
      label = opening ? "正在打开…" : "游戏点餐";
    } else if (readyToSit) {
      detail = "已到窗边座位";
      label = "靠窗坐下";
    } else if (approach) {
      const { room, door } = approach;
      detail = door === room.doors[1] ? "从右门进一楼，去西侧窗口点餐" : "进一楼，沿西窗过道去点餐";
      point = { x: door.x, z: door.z - 1 };
    } else if (returnedTray) {
      detail = "已收盘 · 可从前厅原路出去";
    } else if (local) {
      const stop = routeStop(meal ? seatRoute : orderRoute);
      detail =
        stop?.hint ?? (meal ? "沿西窗过道前往窗边座位" : "海韵一期 · 一楼游戏点餐在西侧柜台");
      point = stop?.point;
    }

    const visible = (local || !!approach) && !dialogOpen();
    if (panel.hidden === visible) panel.hidden = !visible;
    hud.toggleAttribute("data-haiyun-dining-seat", !!chair);
    hud.toggleAttribute("data-haiyun-dining-carrying", meal?.phase === "carrying");
    if (visible) {
      if (status.textContent !== detail) status.textContent = detail;
      if (action.textContent !== label) action.textContent = label;
      action.hidden = !label;
      action.disabled = opening;
      stand.hidden = !chair;
      const standLabel = done ? "起身收盘" : "起身";
      if (stand.textContent !== standLabel) stand.textContent = standLabel;
      cancel.hidden = !meal || done;
    }
    const showGuide = visible && !!point && distance(game.player, point) > 0.25;
    arrow.hidden = !showGuide;
    marker.visible = showGuide && local;
    if (showGuide && point) {
      const heading = Math.atan2(point.x - x, z - point.z) - game.view;
      arrow.style.transform = `rotate(${heading}rad)`;
      if (marker.visible) marker.position.set(point.x, haiyunChair.y + 0.025, point.z);
    }
    updateTray();
  }

  function dialogOpen() {
    return !!document.querySelector("dialog[open]");
  }

  function canInteract() {
    return inside() && !document.hidden && !dialogOpen();
  }

  function changed() {
    refresh();
    wake();
  }

  function discardMeal() {
    meal?.tray.dispose();
    meal = undefined;
    elapsed = 0;
  }

  function closeMenu() {
    generation++;
    opening = false;
    if (menu?.open) menu.close();
    menu = undefined;
  }

  async function order() {
    input.pauseVisit();
    opening = true;
    const ticket = ++generation;
    changed();
    try {
      const { openHaiyunMeal } = await import("./haiyun-meal");
      if (ticket !== generation || !canInteract() || !atHaiyunCounter(game)) return;
      input.pauseVisit();
      const dialog = openHaiyunMeal(action, {
        hasTray: false,
        onOrder(id) {
          if (ticket !== generation || meal || !inside() || !atHaiyunCounter(game)) return false;
          meal = { id, tray: createHaiyunTray(scene, id), phase: "carrying" };
          returnedTray = false;
          updateTray();
          return true;
        },
        onClose() {
          if (menu === dialog) menu = undefined;
          changed();
        },
      });
      menu = dialog;
    } catch (error) {
      if (ticket === generation) input.notify("餐单暂时打不开，请重试");
      console.warn("Haiyun dining menu unavailable", error);
    } finally {
      if (ticket === generation) {
        opening = false;
        changed();
      }
    }
  }

  function leave() {
    if (!seating.leave()) return false;
    input.pauseVisit();
    if (meal?.phase === "finished") {
      discardMeal();
      returnedTray = true;
    } else if (meal) {
      meal.phase = "carrying";
      elapsed = 0;
    }
    changed();
    return true;
  }

  function interact() {
    if (!canInteract()) return false;
    if (seating.chair() && meal) {
      if (meal.phase === "finished") return leave();
      if (meal.phase === "seated") {
        meal.phase = "eating";
        input.pauseVisit();
        changed();
      }
      return true;
    }
    if (meal?.phase === "carrying" && seating.enter()) {
      meal.phase = "seated";
      input.pauseVisit();
      changed();
      return true;
    }
    if (meal || !atHaiyunCounter(game)) return false;
    if (!opening) void order();
    return true;
  }

  function update(dt: number, available: boolean) {
    active = available;
    if (!inside()) {
      if (menu || opening) closeMenu();
      seating.leave();
      discardMeal();
      returnedTray = false;
      guide = undefined;
    } else if (meal && meal.phase !== "carrying" && !seating.chair()) {
      // A route change or another controller released the seat.
      discardMeal();
    } else if (meal?.phase === "eating" && !dialogOpen() && !document.hidden) {
      elapsed += Math.max(0, dt);
      if (elapsed >= mealDuration) {
        meal.tray.portion(meal.id, true);
        meal.phase = "finished";
      }
    }
    refresh();
  }

  action.onclick = interact;
  stand.onclick = leave;
  cancel.onclick = () => {
    if (!canInteract() || !meal) return;
    seating.leave();
    input.pauseVisit();
    discardMeal();
    changed();
  };

  return {
    update,
    interact,
    leave,
    key(event: KeyboardEvent) {
      if (event.code === "Escape" && seating.chair() && canInteract()) {
        event.preventDefault();
        if (!event.repeat) leave();
        return true;
      }
      if (event.code !== "KeyE" || event.repeat || !interact()) return false;
      event.preventDefault();
      return true;
    },
    reset() {
      active = false;
      closeMenu();
      seating.leave();
      discardMeal();
      returnedTray = false;
      guide = undefined;
      changed();
    },
    get chair() {
      return seating.chair();
    },
    get carrying() {
      return meal?.phase === "carrying";
    },
    get heldTray() {
      return meal?.phase === "carrying" ? meal.tray.mesh : undefined;
    },
    get tableTray() {
      return meal && seating.chair() ? meal.tray.mesh : undefined;
    },
    get animated() {
      return meal?.phase === "eating";
    },
  };
}
