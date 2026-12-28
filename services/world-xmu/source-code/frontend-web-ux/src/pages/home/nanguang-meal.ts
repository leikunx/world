import { Mesh, MeshBasicMaterial, RingGeometry, type Scene } from "three";
import type { Game } from "./game";
import { canteen } from "./nanguang-plan";
import { createNanguangSeating, nanguangChairs, type NanguangChair } from "./nanguang-seat";
import { nanguangStations } from "./nanguang-stations";
import { createNanguangTray } from "./nanguang-tray";
import "./nanguang-meal.css";

type DiningFloor = 1 | 2;
type DiningSpot = { floor: DiningFloor; u: number; v: number };
type Station = (typeof nanguangStations)[number];
type Stage = "ordered" | "carrying" | "seated" | "eaten" | "finished";
type Meal = { station: Station; stage: Stage };
const labels = {
  menu: "看菜单",
  collect: "取餐",
  sit: "靠窗坐下",
  dine: "用餐",
  stand: "起身",
} as const;
type Action = keyof typeof labels;

function atWindow(spot: DiningSpot | undefined, station: Station, side: "order" | "collect") {
  if (!spot || spot.floor !== station.floor) return false;
  const { u, v } = station[side];
  return Math.hypot(spot.u - u, spot.v - v) <= 1;
}

export function createNanguangMealSession() {
  let meal: Meal | undefined;
  function order(id: string, spot: DiningSpot | undefined) {
    if ((meal && meal.stage !== "finished") || !spot || !orderWindow(spot)) return false;
    const station = nanguangStations.find((entry) => entry.id === id && entry.floor === spot.floor);
    if (!station) return false;
    meal = { station, stage: "ordered" };
    return true;
  }

  function advance(from: Stage, to: Stage) {
    if (meal?.stage !== from) return false;
    meal = { ...meal, stage: to };
    return true;
  }

  return {
    get meal() {
      return meal;
    },
    order,
    collect(spot: DiningSpot | undefined) {
      return !!meal && atWindow(spot, meal.station, "collect") && advance("ordered", "carrying");
    },
    sit(floor: DiningFloor) {
      return meal?.station.floor === floor && advance("carrying", "seated");
    },
    dine() {
      return advance("seated", "eaten");
    },
    stand() {
      return advance("seated", "carrying") || advance("eaten", "finished");
    },
    reset() {
      meal = undefined;
    },
  };
}

function orderWindow(spot: DiningSpot | undefined) {
  return nanguangStations.find((station) => atWindow(spot, station, "order"));
}

const c = Math.cos(canteen.yaw);
const s = Math.sin(canteen.yaw);
const firstFloor = canteen.base + 2 * canteen.rise;
const secondFloor = firstFloor + 5.25;

function diningPosition(game: Game) {
  if (!game.walkingOnGround || game.falling || game.underground) return;
  const dx = game.player.x - canteen.x;
  const dz = game.player.z - canteen.z;
  const u = dx * c - dz * s;
  const v = dx * s + dz * c;
  if (Math.abs(u) > 8.78 || v >= 0.1 || v <= -43.31) return;
  const support = game.footSupport;
  if (!support?.floor || support.y < firstFloor - 0.07 || support.y > secondFloor + 0.07) return;
  return { u, v, support };
}

function floorSpot(position: ReturnType<typeof diningPosition>): DiningSpot | undefined {
  if (!position) return;
  const { u, v, support } = position;
  const { floor, deck, y } = support;
  if ((floor !== 1 && floor !== 2) || deck.count || deck.platform) return;
  if (Math.abs(y - (floor === 1 ? firstFloor : secondFloor)) > 0.07) return;
  return { floor, u, v };
}

function createSeatMarker(scene: Pick<Scene, "add">) {
  const marker = new Mesh(
    new RingGeometry(0.23, 0.33, 24).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: "#72edab", toneMapped: false }),
  );
  marker.name = "南光餐厅窗边座位提示";
  marker.visible = false;
  scene.add(marker);
  return marker;
}

type Options = { pause: () => void; wake: () => void; scene?: Pick<Scene, "add"> };

export function createNanguangMeal(game: Game, options: Options) {
  const seating = createNanguangSeating(game);
  const session = createNanguangMealSession();
  const panel = document.createElement("div");
  panel.id = "nanguangMeal";
  panel.hidden = true;
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "南光餐厅 · 游戏模拟点餐");
  panel.innerHTML = `
    <span id="nanguangMealStatus" role="status"></span>
    <button id="nanguangMealAction" type="button" aria-keyshortcuts="E"></button>
    <button id="nanguangMealStand" type="button" hidden>起身</button>`;
  document.getElementById("hud")!.append(panel);
  const action = panel.querySelector<HTMLButtonElement>("#nanguangMealAction")!;
  const stand = panel.querySelector<HTMLButtonElement>("#nanguangMealStand")!;
  const status = panel.querySelector<HTMLSpanElement>("#nanguangMealStatus")!;
  const menu = document.createElement("dialog");
  menu.id = "nanguangMealMenu";
  menu.setAttribute("aria-labelledby", "nanguangMealTitle");
  menu.innerHTML = `
    <form>
      <h2 id="nanguangMealTitle">南光餐厅 · 游戏模拟菜单</h2>
      <p>以游戏内窗口类别点餐。无需付款。现实菜品和营业时间待核。</p>
      <fieldset>
        <legend></legend>
        <div id="nanguangMealChoices"></div>
      </fieldset>
      <div class="nanguang-meal-buttons">
        <button type="button" id="nanguangMealCancel">返回</button>
        <button type="submit" id="nanguangMealOrder" disabled>点餐</button>
      </div>
    </form>`;
  document.body.append(menu);
  const form = menu.querySelector("form")!;
  const legend = menu.querySelector("legend")!;
  const choices = menu.querySelector("#nanguangMealChoices")!;
  const submit = menu.querySelector<HTMLButtonElement>("#nanguangMealOrder")!;
  let tray: ReturnType<typeof createNanguangTray> | undefined;
  let seatMarker: ReturnType<typeof createSeatMarker> | undefined;
  let enabled = false;

  function offer(): {
    spot: DiningSpot | undefined;
    chair: NanguangChair | undefined;
    next?: Action;
    detail: string;
  } {
    const chair = seating.chair();
    const position = chair ? undefined : diningPosition(game);
    if (!chair && !position) {
      session.reset();
      if (menu.open) menu.close();
    } else if (!chair) {
      // External travel or another activity may have released the seat.
      session.stand();
    }
    const spot = floorSpot(position);
    const meal = session.meal;
    switch (meal?.stage) {
      case "ordered": {
        const ready = atWindow(spot, meal.station, "collect");
        return {
          spot,
          chair,
          next: ready ? "collect" : undefined,
          detail: `到 ${meal.station.floor} 楼「${meal.station.name}」右侧取餐`,
        };
      }
      case "carrying": {
        const chairNearby = spot?.floor === meal.station.floor && seating.available();
        return {
          spot,
          chair,
          next: chairNearby ? "sit" : undefined,
          detail: `已取餐 · 到 ${meal.station.floor} 楼窗边${options.scene ? "绿圈" : "第二排"}`,
        };
      }
      case "seated":
        return { spot, chair, next: "dine", detail: `托盘 · ${meal.station.name}` };
      case "eaten":
        return { spot, chair, next: "stand", detail: "用餐结束" };
      default: {
        const station = orderWindow(spot);
        const exit = spot?.floor === 1 ? "沿出口标识步行离开" : "沿楼梯到一楼出口";
        return {
          spot,
          chair,
          next: station ? "menu" : undefined,
          detail: station ? `${station.name}窗口 · 游戏模拟` : meal ? exit : "",
        };
      }
    }
  }

  function refresh(available: boolean) {
    enabled = available;
    const { chair, next, detail } = offer();
    const label = next ? labels[next] : "";
    panel.hidden = !enabled || !detail;
    action.hidden = !label;
    if (action.textContent !== label) action.textContent = label;
    stand.hidden = !chair || session.meal?.stage !== "seated";
    if (status.textContent !== detail) status.textContent = detail;
    const meal = session.meal;
    const stage = meal?.stage;
    const markedChair =
      enabled && meal?.stage === "carrying"
        ? nanguangChairs.find(({ floor }) => floor === meal.station.floor)
        : undefined;
    if (markedChair && !seatMarker && options.scene) seatMarker = createSeatMarker(options.scene);
    if (seatMarker) {
      seatMarker.visible = !!markedChair;
      if (markedChair)
        seatMarker.position.set(
          markedChair.approach.x,
          markedChair.y + 0.01,
          markedChair.approach.z,
        );
    }
    const showTray = enabled && (stage === "carrying" || stage === "seated" || stage === "eaten");
    if (tray) tray.mesh.visible = showTray;
    if (showTray && meal && options.scene) {
      tray ??= createNanguangTray(options.scene, meal.station.name);
      tray.portion(meal.station.name, stage === "eaten");
      const mesh = tray.mesh;
      if (chair) {
        const { x, y, z } = chair.table;
        mesh.position.set(x, y, z);
        mesh.rotation.y = -chair.yaw;
      } else {
        const eyeLevel = game.roomView || game.firstPerson || game.closeCamera;
        const yaw = eyeLevel ? game.view : game.player.yaw;
        const reach = eyeLevel ? 0.64 : 0.49;
        mesh.position.set(
          game.player.x + Math.sin(yaw) * reach,
          game.height + (eyeLevel ? 1.21 : 1.03),
          game.player.z - Math.cos(yaw) * reach,
        );
        mesh.rotation.y = -yaw;
      }
    }
  }

  function changed() {
    refresh(enabled);
    options.wake();
  }

  function openMenu(floor: DiningFloor) {
    legend.textContent = `${floor} 楼窗口`;
    choices.replaceChildren();
    for (const station of nanguangStations) {
      if (station.floor !== floor) continue;
      const option = document.createElement("label");
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "nanguangStation";
      radio.value = station.id;
      option.append(radio, station.name);
      choices.append(option);
    }
    submit.disabled = true;
    menu.showModal();
  }

  function leave() {
    if (!seating.leave()) return false;
    options.pause();
    session.stand();
    changed();
    return true;
  }

  function interact() {
    if (!enabled || document.hidden || document.querySelector("dialog[open]")) return false;
    const { next, spot } = offer();
    if (!next) return false;
    if (next === "stand") return leave();
    options.pause();
    switch (next) {
      case "menu":
        if (spot) openMenu(spot.floor);
        break;
      case "collect":
        session.collect(spot);
        break;
      case "sit":
        if (spot && seating.enter()) session.sit(spot.floor);
        break;
      case "dine":
        session.dine();
    }
    changed();
    return true;
  }

  form.onchange = () => {
    submit.disabled = !form.querySelector("input:checked");
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const id = form.querySelector<HTMLInputElement>("input:checked")?.value;
    if (menu.open && id && session.order(id, floorSpot(diningPosition(game)))) menu.close();
  };
  menu.querySelector<HTMLButtonElement>("#nanguangMealCancel")!.onclick = () => menu.close();
  menu.addEventListener("close", changed);
  action.onclick = interact;
  stand.onclick = leave;
  return {
    get active() {
      return !!seating.chair();
    },
    get chair() {
      return seating.chair();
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
      if (event.code !== "KeyE" || event.repeat || !interact()) return false;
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
