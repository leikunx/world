import type { Game } from "./game";
import type { Input } from "./hud";
import type { WalkSurfaces } from "./walk-surfaces";

// These offsets also place the lectern in the classroom model.
export const lecternAcross = 2.06;
export const lecternFromBack = 2.12;
export const economicsCourse = "经济学原理";

type Room = NonNullable<ReturnType<WalkSurfaces["roomAt"]>>;

export function nearEconomicsLectern(name: string | undefined, room: Room, x: number, z: number) {
  if (name !== "钟铭选楼" || room.code !== "202") return false;
  const dx = x - room.x;
  const dz = z - room.z;
  const across = dx * room.c - dz * room.s + lecternAcross;
  const fromLectern = dx * room.s + dz * room.c + room.depth - lecternFromBack;
  return across * across + fromLectern * fromLectern <= 2.5 ** 2;
}

function atLectern(g: Game) {
  const support = g.footSupport;
  if (support?.floor !== 2 || support.deck.count) return false;
  const { x, z } = g.player;
  const room = g.walks?.roomAt(x, z, support.y);
  return !!room && nearEconomicsLectern(g.areaAt(x, z)?.name, room, x, z);
}

export class ClassroomLectern {
  private readonly prompt = document.createElement("button");
  private loading = false;

  constructor(private readonly input: Input) {
    const button = this.prompt;
    button.id = "classroomExercise";
    button.type = "button";
    button.className = "round";
    button.title = "讲台练习 · 试调价 (E)";
    button.setAttribute("aria-label", "讲台练习 · 试调价");
    button.setAttribute("aria-keyshortcuts", "E");
    button.setAttribute("aria-haspopup", "dialog");
    button.style.cssText =
      "width:auto;padding-inline:12px;display:flex;gap:4px;align-items:center;justify-content:center;white-space:nowrap";
    button.innerHTML = "<kbd>E</kbd><span>试调价</span>";
    button.onclick = this.enter;
    button.onkeydown = (event) => {
      if (event.code === "Space") event.stopPropagation();
    };
    document.getElementById("actions")!.prepend(button);
  }

  offer(near: boolean) {
    this.prompt.hidden = !near;
  }

  private available() {
    const { input } = this;
    return (
      !input.trials?.active &&
      !input.ride?.active &&
      !document.hidden &&
      !document.querySelector("dialog[open]") &&
      document.getElementById("viewfinder")!.hidden &&
      atLectern(input.g)
    );
  }

  enter = () => {
    if (!this.available()) return false;
    if (this.loading) return true;
    this.loading = true;
    this.prompt.setAttribute("aria-busy", "true");
    const { input } = this;
    input.releaseMouse();
    input.clearInput();
    const relocation = input.g.relocations;
    void import("./classroom-exercise")
      .then(({ openClassroomExercise }) => {
        if (input.g.relocations !== relocation || !this.available()) return;
        input.releaseMouse();
        input.clearInput();
        openClassroomExercise(this.prompt);
      })
      .catch(() => input.notify("练习暂时打不开，请再试一次"))
      .finally(() => {
        this.loading = false;
        this.prompt.removeAttribute("aria-busy");
      });
    return true;
  };
}
