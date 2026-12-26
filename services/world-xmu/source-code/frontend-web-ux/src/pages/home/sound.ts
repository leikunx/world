import type { Game } from "./game";
import type { soundscape } from "./soundscape";

// Both the HUD and the concert programme unlock this same context on the
// original gesture stack. This matters on Safari, even on a cached visit.
export function audio(notify: (message: string) => void) {
  const button = document.querySelector<HTMLButtonElement>("#audio")!;
  if (!window.AudioContext) button.hidden = true;
  let ctx: AudioContext | undefined;
  let mixer: ReturnType<typeof soundscape> | undefined;
  let opening: Promise<AudioContext | undefined> | undefined;
  const switches = new Set<(state: "on" | "off" | "error") => void>();
  function off(state: "off" | "error" = "off") {
    const current = ctx;
    ctx = undefined;
    mixer = undefined;
    opening = undefined;
    button.setAttribute("aria-pressed", "false");
    button.removeAttribute("aria-busy");
    for (const listener of switches) listener(state);
    if (current && current.state !== "closed") void current.close().catch(() => {});
  }
  function unavailable() {
    off("error");
    notify("音效暂时不可用，请稍后再试");
  }
  function enable(): Promise<AudioContext | undefined> {
    try {
      if (ctx && ctx.state !== "closed") {
        if (opening) return opening;
        const current = ctx;
        if (current.state === "running") return Promise.resolve(current);
        return current
          .resume()
          .then(() => (ctx === current ? current : undefined))
          .catch(() => {
            if (ctx === current) unavailable();
            return undefined;
          });
      }
      const current = (ctx = new AudioContext());
      button.setAttribute("aria-pressed", "true");
      button.setAttribute("aria-busy", "true");
      return (opening = Promise.all([import("./soundscape"), current.resume()])
        .then(([module]) => {
          if (ctx !== current) return;
          mixer = module.soundscape(current);
          button.removeAttribute("aria-busy");
          opening = undefined;
          return current;
        })
        .catch(() => {
          if (ctx === current) unavailable();
          return undefined;
        }));
    } catch {
      unavailable();
      return Promise.resolve(undefined);
    }
  }
  button.onclick = () => {
    if (ctx) off();
    else
      void enable().then((current) => {
        if (current && current === ctx && current.state === "running")
          for (const listener of switches) listener("on");
      });
  };
  document.addEventListener("visibilitychange", () => {
    const current = ctx;
    if (!current) return;
    mixer?.silence();
    const action = document.hidden ? current.suspend() : current.resume();
    void action.catch(() => {
      if (ctx === current) unavailable();
    });
  });
  const tick = (game: Game, paused: boolean) => mixer?.tick(game, paused);
  return Object.assign(tick, {
    cue: (notes: number[]) => mixer?.cue(notes),
    enable,
    onSwitch(listener: (state: "on" | "off" | "error") => void) {
      switches.add(listener);
      return () => switches.delete(listener);
    },
  });
}
export type GameAudio = ReturnType<typeof audio>;
