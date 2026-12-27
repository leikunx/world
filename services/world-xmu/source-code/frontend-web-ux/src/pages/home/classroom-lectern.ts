import type { Game } from "./game";
import type { Input } from "./hud";
import type { WalkSurfaces } from "./walk-surfaces";

// These offsets also place the lectern in the classroom model.
export const lecternAcross = 2.06;
export const lecternFromBack = 2.12;
export const economicsCourse = "经济学原理";

type Room = NonNullable<ReturnType<WalkSurfaces["roomAt"]>>;
type Activity = "economics" | "calculus";

const labels: Record<Activity, string> = {
  economics: "试调价",
  calculus: "找水平切线",
};

export function classroomActivityAt(
  name: string | undefined,
  room: Room,
  x: number,
  z: number,
): Activity | undefined {
  let activity: Activity;
  if (name === "钟铭选楼" && room.code === "202") activity = "economics";
  else if (name === "庄汉水楼" && room.code === "203") activity = "calculus";
  else return;
  const dx = x - room.x;
  const dz = z - room.z;
  const side = activity === "economics" ? -1 : 1;
  const across = dx * room.c - dz * room.s - side * lecternAcross;
  const fromLectern = dx * room.s + dz * room.c + room.depth - lecternFromBack;
  if (across * across + fromLectern * fromLectern <= 2.5 ** 2) return activity;
}

function atLectern(g: Game) {
  const support = g.footSupport;
  if (support?.floor !== 2 || support.deck.count) return;
  const { x, z } = g.player;
  const room = g.walks?.roomAt(x, z, support.y);
  if (room) return classroomActivityAt(g.areaAt(x, z)?.name, room, x, z);
}

export class ClassroomLectern {
  private readonly prompt = document.createElement("button");
  private loading = false;
  private activity?: Activity;

  constructor(private readonly input: Input) {
    const button = this.prompt;
    button.id = "classroomExercise";
    button.type = "button";
    button.className = "round";
    button.setAttribute("aria-keyshortcuts", "E");
    button.setAttribute("aria-haspopup", "dialog");
    button.style.cssText =
      "width:auto;padding-inline:12px;display:flex;gap:4px;align-items:center;justify-content:center;white-space:nowrap";
    button.innerHTML = "<kbd>E</kbd><span></span>";
    button.hidden = true;
    button.onclick = this.enter;
    button.onkeydown = (event) => {
      if (event.code === "Space") event.stopPropagation();
    };
    document.getElementById("actions")!.prepend(button);
  }

  offer(activity: Activity | undefined) {
    this.prompt.hidden = !activity;
    if (!activity || activity === this.activity) return;
    this.activity = activity;
    const label = labels[activity];
    this.prompt.title = `讲台练习 · ${label} (E)`;
    this.prompt.setAttribute("aria-label", `讲台练习 · ${label}`);
    this.prompt.querySelector("span")!.textContent = label;
  }

  private available() {
    const { input } = this;
    if (
      input.trials?.active ||
      input.ride?.active ||
      document.hidden ||
      document.querySelector("dialog[open]") ||
      !document.getElementById("viewfinder")!.hidden
    )
      return;
    return atLectern(input.g);
  }

  enter = () => {
    const activity = this.available();
    if (!activity) return false;
    if (this.loading) return true;
    this.loading = true;
    this.prompt.setAttribute("aria-busy", "true");
    const { input } = this;
    input.pauseVisit();
    const relocation = input.g.relocations;
    const exercise =
      activity === "economics"
        ? import("./classroom-exercise").then(({ openClassroomExercise }) => openClassroomExercise)
        : import("./classroom-tangent").then(
            ({ openClassroomTangent }) =>
              () =>
                openClassroomTangent(this.prompt, input.captureClassroomWindow),
          );
    void exercise
      .then((open) => {
        if (input.g.relocations !== relocation || this.available() !== activity) return;
        input.pauseVisit();
        open(this.prompt);
      })
      .catch(() => input.notify("练习暂时打不开，请再试一次"))
      .finally(() => {
        this.loading = false;
        this.prompt.removeAttribute("aria-busy");
      });
    return true;
  };
}
