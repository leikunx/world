import {
  BoxGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  type Scene,
} from "three";
import type { Game } from "./game";
import { canteen } from "./nanguang-plan";
import { createNanguangSeating, nanguangChairs, type NanguangChair } from "./nanguang-seat";
import { nanguangStations } from "./nanguang-stations";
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

function createTray(scene: Pick<Scene, "add">) {
  const pieces = [
    [0, 0.014, 0, 0.43, 0.028, 0.32, "#6b3f29"],
    [0, 0.031, -0.15, 0.43, 0.022, 0.021, "#6b3f29"],
    [0, 0.031, 0.15, 0.43, 0.022, 0.021, "#6b3f29"],
    [-0.203, 0.031, 0, 0.023, 0.022, 0.28, "#6b3f29"],
    [0.203, 0.031, 0, 0.023, 0.022, 0.28, "#6b3f29"],
    [-0.061, 0.046, 0, 0.23, 0.037, 0.22, "#e3d7bd"],
    [0.127, 0.049, -0.044, 0.096, 0.043, 0.102, "#e3d7bd"],
    [-0.061, 0.068, -0.009, 0.181, 0.018, 0.17, "#b67849"],
  ] as const;
  const tray = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshStandardMaterial({ roughness: 0.68 }),
    pieces.length,
  );
  const matrix = new Matrix4();
  const tint = new Color();
  pieces.forEach(([x, y, z, width, height, depth, color], i) => {
    tray.setMatrixAt(i, matrix.makeScale(width, height, depth).setPosition(x, y, z));
    tray.setColorAt(i, tint.set(color));
  });
  tray.name = "南光餐厅托盘";
  tray.visible = false;
  scene.add(tray);
  return tray;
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
  let tray: ReturnType<typeof createTray> | undefined;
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
    if (showTray && !tray && options.scene) tray = createTray(options.scene);
    if (tray) {
      tray.visible = showTray;
      if (showTray) {
        tray.count = tray.instanceMatrix.count - (stage === "eaten" ? 1 : 0);
        if (chair) {
          const { x, y, z } = chair.table;
          tray.position.set(x, y, z);
          tray.rotation.y = -chair.yaw;
        } else {
          const eyeLevel = game.roomView || game.firstPerson || game.closeCamera;
          const yaw = eyeLevel ? game.view : game.player.yaw;
          const reach = eyeLevel ? 0.64 : 0.49;
          tray.position.set(
            game.player.x + Math.sin(yaw) * reach,
            game.height + (eyeLevel ? 1.21 : 1.03),
            game.player.z - Math.cos(yaw) * reach,
          );
          tray.rotation.y = -yaw;
        }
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
