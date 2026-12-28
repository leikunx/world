import type * as T from "three";
import type { Experience } from "../../../../backend-service/characters";
import type { Input } from "./hud";
import type { CampusLife } from "./campus-life";
import type { protagonist } from "./hero";
import { previewLook, setSkin, skinName, characters } from "./outfits";
import { openWardrobe } from "./wardrobe";

export type View = Pick<
  import("./wardrobe-camera").WardrobeCamera,
  "compose" | "capture" | "cancel"
> & { readonly light: number; readonly active?: boolean };
type End = (success: boolean, error?: string) => void;
type Options = {
  input: Input;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  ready: () => Promise<unknown>;
  prepare: Awaited<ReturnType<typeof protagonist>>["prepareCharacter"];
  campus: () => CampusLife | undefined;
  view: (next?: View) => void;
  story: (id: "sword" | "night", end: End) => void;
  save: () => void;
};
export function wardrobeFlow(options: Options, reward: boolean) {
  const { input, scene, camera, prepare, ready, campus, view, save } = options;
  const game = input.g;
  const start = (step: Experience, end: End) => {
    if (step === "sword" || step === "night") return options.story(step, end);
    // Only the lens travels. The saved player, driving route, time of day,
    // and any mid-air landing stay exactly where the fitting room opened.
    const dialog = document.querySelector<HTMLDialogElement>("#journey")!;
    let finished = false;
    const finish: End = (success, error) => {
      if (finished) return;
      finished = true;
      view();
      dialog.oncancel = dialog.onclose = null;
      dialog.close();
      dialog.replaceChildren();
      delete dialog.dataset.page;
      end(success, error);
    };
    dialog.innerHTML =
      '<div class="journeyWait" role="status">正在前往取景点… <button>取消</button></div>';
    dialog.querySelector("button")!.onclick = () => finish(false);
    dialog.oncancel = (event) => {
      event.preventDefault();
      finish(false);
    };
    dialog.onclose = () => {
      if (!dialog.open) finish(false);
    };
    dialog.showModal();
    async function enter() {
      const prepareView =
        step === "lake" || step === "field" || step === "swan" || step === "kite"
          ? import("./wardrobe-camera").then(({ WardrobeCamera }) => () => {
              const lens = new WardrobeCamera(scene, camera, dialog);
              view(lens);
              lens.start(step, finish);
            })
          : import("./fox-quest").then(({ FoxQuest }) => () => {
              const lens = new FoxQuest(scene, camera, dialog);
              view(lens);
              lens.start(Number(step.slice(3)), finish);
            });
      const [begin] = await Promise.all([prepareView, ready()]);
      if (finished || !dialog.open) return;
      dialog.oncancel = dialog.onclose = null;
      dialog.dataset.page = "journey";
      begin();
    }
    void enter().catch((error) => {
      console.warn("Unable to start wardrobe experience", error);
      finish(false, "场景加载失败，请重试");
    });
  };
  const look = previewLook(game, reward ? "changfeng" : game.character);
  if (reward) setSkin(look, 3);
  input.menu.close();
  openWardrobe(
    {
      game,
      prepare,
      start,
      stamps: () => campus()?.book.marks.size ?? 0,
      record(step) {
        if (!game.experiences.includes(step)) game.experiences.push(step);
        save();
      },
      wear(look) {
        Object.assign(game, look);
        game.syncArmor(true);
        const book = campus()?.book;
        if (book && look.character === "changfeng") {
          book.color = game.rewardFinish;
          book.save();
        }
        save();
        input.refreshOptions();
        input.lastMode = "";
        input.notify(
          characters[look.character] +
            " · " +
            skinName(game) +
            (game.driving ? " · 下车后可见" : ""),
        );
      },
      cancel: input.openMap,
    },
    look,
  );
}
