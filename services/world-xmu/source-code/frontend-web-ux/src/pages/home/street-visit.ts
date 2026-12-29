import * as T from "three";
import { Campus } from "./campus";
import type { Input } from "./hud";
import { streetActivity, type Stall } from "./street-plan";
import { StreetArt } from "./street-art";
import { streetLights } from "./street-lights";
import "./street-visit.css";

type District = "market" | "cats";
type Street = { group: T.Group; updateLight: () => void; count?: (n: number) => void };
async function furnish(kind: District, input: Input, high: boolean): Promise<Street> {
  const layer = new T.Scene(),
    group = new T.Group();
  group.name = kind === "market" ? "学生公寓小吃街" : "顶澳仔猫街";
  const c = Campus.forWorld(layer, input.g, high);
  const art = new StreetArt(c);
  const lights = streetLights(c, kind === "market");
  let count;
  if (kind === "market") {
    const { marketStalls } = await import("./market-stalls");
    marketStalls(c, art, lights);
  } else {
    const { catWalk } = await import("./cat-lane");
    count = catWalk(c, art, lights);
  }
  c.flush();
  art.finish();
  group.add(...layer.children.slice());
  const updateLight = lights.finish(group);
  updateLight();
  return { group, count, updateLight };
}

function order(input: Input, stall: Stall, done: () => void) {
  const [dish, a, b, reply] = stall.menu;
  input.pauseVisit();
  const dialog = document.createElement("dialog");
  dialog.id = "streetMeal";
  dialog.setAttribute("aria-labelledby", "streetDish");
  const title = document.createElement("h2");
  title.id = "streetDish";
  title.textContent = dish;
  const stallName = document.createElement("div");
  stallName.textContent = "学生公寓小吃街";
  const prompt = document.createElement("p");
  prompt.setAttribute("role", "status");
  prompt.textContent = "摊主说「刚好轮到你啦，想要哪种口味？」";
  const choices = document.createElement("div");
  choices.className = "streetChoices";
  const back = document.createElement("button");
  back.type = "button";
  back.textContent = "先逛逛";
  back.onclick = () => dialog.close();
  for (const option of [a, b]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = option;
    button.onclick = () => {
      if (!dialog.open || streetActivity(input.g) !== stall) {
        dialog.close();
        return;
      }
      choices.remove();
      title.textContent = dish + " · " + option;
      prompt.textContent = "摊主说「" + reply + "」";
      back.textContent = "拿好，继续逛";
      back.focus();
    };
    choices.append(button);
  }
  const note = document.createElement("small");
  note.textContent = "游戏体验 · 无需付款";
  dialog.append(stallName, title, prompt, choices, back, note);
  dialog.addEventListener(
    "close",
    () => {
      dialog.remove();
      done();
    },
    { once: true },
  );
  document.body.append(dialog);
  dialog.showModal();
}

export function startStreetVisit(scene: T.Scene, input: Input, high: boolean, wake: () => void) {
  const loaded: Partial<Record<District, Street>> = {};
  const retry: Record<District, number> = { market: 0, cats: 0 };
  const canvas = document.getElementById("world")!;
  const hint = document.createElement("button");
  hint.id = "streetAction";
  hint.type = "button";
  hint.hidden = true;
  hint.setAttribute("aria-keyshortcuts", "E");
  document.getElementById("hud")!.append(hint);
  const g = input.g;
  let presses = 0;
  let available = false;
  let active: District | undefined;
  function show(text: string) {
    if (hint.hidden === !!text) hint.hidden = !text;
    if (hint.textContent !== text) hint.textContent = text;
  }
  function interact() {
    if (!available || hint.hidden || document.hidden || document.querySelector("dialog[open]"))
      return false;
    const target = streetActivity(g);
    if (!target) return false;
    if (target === "paw") {
      if (!loaded.cats?.count) return false;
      loaded.cats.count(++presses);
      input.notify("第 " + presses + " 次 · 轻声路过，让猫咪安心休息。");
      hint.animate?.([{ backgroundColor: "#fff9df" }, { backgroundColor: "#ffe1a4" }], {
        duration: 160,
      });
      wake();
    } else {
      show("");
      order(input, target, wake);
    }
    return true;
  }
  hint.onclick = interact;
  function update(kind: District | undefined, interactive: boolean) {
    const ready = kind && loaded[kind];
    if (active !== kind || (ready && canvas.dataset.street !== kind)) {
      active = kind;
      if (loaded.cats) loaded.cats.group.visible = kind === "cats";
      if (loaded.market) loaded.market.group.visible = kind === "market";
      if (ready) canvas.dataset.street = kind;
      else delete canvas.dataset.street;
    }
    if (kind && !ready && performance.now() >= retry[kind]) {
      retry[kind] = Infinity;
      void furnish(kind, input, high)
        .then((part) => {
          part.group.visible = active === kind;
          scene.userData.lightAddedMeshes?.(part.group);
          scene.add(part.group);
          loaded[kind] = part;
          wake();
        })
        .catch((error) => {
          retry[kind] = performance.now() + 6000;
          console.warn("街区细节暂未载入", error);
        });
    }
    if (ready) ready.updateLight();
    available = !!ready && interactive && !g.canEnter;
    const activity = available ? streetActivity(g) : undefined;
    const key = input.mobile ? "" : "E  ";
    show(
      activity === "paw"
        ? key + "按下护猫爪印" + (presses ? " · 本次 " + presses : "")
        : activity
          ? key + "点一份" + activity.menu[0]
          : "",
    );
  }
  return { interact, update };
}
