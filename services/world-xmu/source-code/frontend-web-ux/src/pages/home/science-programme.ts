import type { Input } from "./hud";
import { science, southStair } from "./science-plan";

const porchHeight = science.apron + science.risers * science.rise;

const entrances = [
  {
    frame: science,
    u: 0,
    halfWidth: 21.5,
    label: "西门告示",
    place: "科学艺术中心 · 西门廊",
    access: "可从西广场登大阶，在玻璃门外的门廊步行。",
  },
  {
    frame: southStair,
    u: southStair.u,
    halfWidth: 4.3,
    label: "南门告示",
    place: "科学艺术中心 · 南门廊",
    access: "可从芙蓉路登南梯，步行至二楼门廊。",
  },
] as const;

export type ScienceEntrance = (typeof entrances)[number];

function atPorch({ frame, u, halfWidth }: ScienceEntrance, x: number, z: number) {
  const dx = x - frame.x;
  const dz = z - frame.z;
  const c = Math.cos(frame.yaw);
  const s = Math.sin(frame.yaw);
  const across = dx * c - dz * s - u;
  const depth = dx * s + dz * c;
  return Math.abs(across) <= halfWidth && depth >= frame.door && depth <= frame.lip;
}

export function scienceProgramme(input: Input) {
  let prompt: HTMLButtonElement | undefined;
  let shown: ScienceEntrance | undefined;
  let pending = false;
  const viewfinder = document.getElementById("viewfinder")!;

  function nearby() {
    const { g } = input;
    const { x, z } = g.player;
    // Both walkable landings share a height. The doors and the annex sit
    // over lower ground, so a plan-view match alone is insufficient.
    if (
      x < -770 ||
      x > -680 ||
      z < -204 ||
      z > -95 ||
      Math.abs(g.height - porchHeight) > 0.15 ||
      !g.walkingOnGround ||
      g.falling ||
      g.underground ||
      g.footSupport?.deck.count !== 0 ||
      input.ride?.active ||
      input.trials?.active ||
      !viewfinder.hidden
    )
      return;
    return entrances.find((entrance) => atPorch(entrance, x, z));
  }

  function refresh() {
    const entrance = nearby();
    if (entrance === shown) return;
    shown = entrance;
    if (!entrance) {
      if (prompt) prompt.hidden = true;
      return;
    }
    if (!prompt) {
      prompt = document.createElement("button");
      prompt.id = "scienceProgrammeOpen";
      prompt.type = "button";
      prompt.className = "round";
      prompt.style.cssText =
        "display:flex;gap:4px;align-items:center;justify-content:center;width:auto;padding-inline:8px;white-space:nowrap";
      prompt.setAttribute("aria-keyshortcuts", "E");
      prompt.setAttribute("aria-haspopup", "dialog");
      prompt.innerHTML = '<kbd aria-hidden="true">E</kbd><span></span>';
      prompt.onclick = open;
      prompt.onkeydown = (event) => {
        if (event.code === "Space") event.stopPropagation();
      };
      document.getElementById("actions")!.prepend(prompt);
    }
    prompt.querySelector("span")!.textContent = entrance.label;
    prompt.title = `${entrance.place} · 查看活动告示 (E)`;
    prompt.hidden = false;
  }

  function open() {
    const entrance = nearby();
    if (!entrance || document.hidden || document.querySelector("dialog[open]")) return false;
    if (pending) return true;
    refresh();
    const opener = prompt!;
    // Release movement before requesting the panel, then check the player's
    // position and UI again in case they leave while the request is in flight.
    input.pauseVisit();
    const relocation = input.g.relocations;
    pending = true;
    opener.setAttribute("aria-busy", "true");
    void import("./science-programme-dialog")
      .then(({ openScienceProgramme }) => {
        if (
          input.g.relocations !== relocation ||
          nearby() !== entrance ||
          document.hidden ||
          document.querySelector("dialog[open]")
        )
          return;
        input.pauseVisit();
        openScienceProgramme(entrance, opener);
      })
      .catch(() => input.notify("活动告示暂时打不开，请再试一次"))
      .finally(() => {
        pending = false;
        opener.removeAttribute("aria-busy");
      });
    return true;
  }

  return { refresh, open };
}
