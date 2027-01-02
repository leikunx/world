import {
  characters,
  required,
  seriesOf,
  unlocked,
  type Character,
  type Experience,
  type Series,
} from "../../../../backend-service/characters";
import type { Game } from "./game";
import { previewLook, setSkin, skinIndex, skinName, skinNames, type Wardrobe } from "./outfits";
import { dyes } from "./roster-paint";
import { fitting } from "./wardrobe-loading";
import { clues } from "./fox-clues";
import "./wardrobe.css";

type Access = {
  game: Game;
  stamps: () => number;
  prepare: (character: Character, outfit: number) => Promise<void>;
  wear: (look: Wardrobe) => void;
  cancel: () => void;
  start: (step: Experience, end: (success: boolean, error?: string) => void) => void;
  record: (step: Experience) => void;
};

const cast = Object.keys(characters) as Character[];
// The original twelve portraits share an atlas. Its slots stay fixed when the list moves.
const displayOrder: Character[] = cast.filter((id) => id !== "ironman");
displayOrder.splice(1, 0, "ironman");
const titles: Record<Series, [string, string]> = {
  jet: ["喷气飞行", "喷气背包"],
  mech: ["机甲飞行", "空中观景"],
  sword: ["御剑仙侠", "演武试剑"],
  fox: ["花影灵狐", "凤凰寻踪"],
  night: ["月夜黑翼", "隧道追影"],
  sea: ["白城逐浪", "山海取景"],
};
const role: Record<Character, string> = {
  lanyu: "青年飞行员",
  qingxian: "元气飞行员",
  changfeng: "重装机甲",
  linling: "机甲指挥官",
  ironman: "纳米战甲",
  lingchuan: "潇洒剑客",
  tingxue: "清冷剑仙",
  yanfei: "摇扇公子",
  qitang: "花间灵狐",
  chenzhou: "冷峻夜行者",
  yelan: "月影领航员",
  linyu: "白城冲浪手",
  zhiqing: "海风摄影师",
};
const details: Record<Series, string> = {
  jet: "双喷口升空，降落时展开滑翔伞。",
  mech: "看完两段空中环绕，各 6 秒，顺序不限。",
  sword: "飞过演武海岸的七道风门，踏剑穿过最后一门。",
  fox: "在五处校园风景里找到小狐狸，点亮五朵凤凰花。",
  night: "骑摩托追上羽影，通过八道旗门，再驶出隧道。",
  sea: "分别拍下湖面天鹅与白城风筝，两张照片都要确认。",
};
const paint = [
  ["#f4f6fc", "#202940", "#e52c3f"],
  ["#303447", "#ffcd76", "#ff6c25"],
  ["#2466ac", "#d1ffff", "#4ff6e1"],
  ["#aa2326", "#ffc28b", "#7deadc"],
];
const suit = ["#e5f4fc", "#2672ab", "#ff9a32"];
const lock =
  '<svg class="lookLock" aria-label="未解锁" viewBox="0 0 20 20"><rect x="4" y="9" width="12" height="9" rx="2"/><path d="M6 9V6a4 4 0 1 1 8 0v3"/></svg>';
const pairs = (series: Series) =>
  cast
    .filter((id) => seriesOf[id] === series)
    .map((id) => characters[id])
    .join("、");
const steps = {
  lake: "芙蓉湖",
  field: "上弦场",
  sword: "演武试剑",
  night: "隧道追影",
  swan: "湖上天鹅",
  kite: "白城风筝",
  fox0: "一",
  fox1: "二",
  fox2: "三",
  fox3: "四",
  fox4: "五",
};
const template = `
  <div class="lookTitle">
    <h2>角色装扮</h2>
    <span class="lookProgress"></span>
    <button id="wardrobeClose" aria-label="关闭角色装扮">×</button>
  </div>
  <div class="lookLayout">
    <section class="lookStage" aria-label="搭配预览">
      <div class="lookCaption"><span></span><h3></h3></div>
      <canvas id="wardrobeStage" aria-label="三维角色预览，拖动旋转，双指或滚轮缩放"></canvas>
      <div class="lookWait" role="status" hidden><span></span><button id="wardrobeRetry" hidden>重新加载</button></div>
      <div class="lookDetail" role="status" hidden><span></span><button hidden>加载高清</button></div>
      <div class="lookTools">
        <button id="wardrobeSpin" title="旋转一周"><svg viewBox="0 0 24 24"><path d="M8 18C-2 16 0 9 12 9s14 7 4 9M6 15l3 3-4 2M12 3v12"/></svg>转一圈</button>
        <button id="wardrobeFace" aria-pressed="false"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg><span>近看</span></button>
        <button id="wardrobeFly" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M3 11 21 3l-8 18-3-7zM10 14 21 3"/></svg><span>试飞</span></button>
      </div>
    </section>
    <section class="lookOptions" aria-label="服装选择">
      <div class="lookLists">
        <section><h3>角色</h3><div class="lookCast" role="group" aria-label="角色"></div></section>
        <section><h3>皮肤</h3><div class="lookSkins" role="group" aria-label="皮肤"></div></section>
      </div>
      <section class="lookChallenge" aria-label="系列体验"></section>
      <div class="lookConfirm">
        <div aria-live="polite"><strong></strong><span></span></div>
        <button id="wardrobeUse">使用</button>
      </div>
    </section>
  </div>`;

export function openWardrobe(access: Access, initial = previewLook(access.game), message = "") {
  const dialog = document.querySelector<HTMLDialogElement>("#wardrobe")!;
  if (dialog.open) return;
  dialog.innerHTML = template;
  const find = <E extends HTMLElement = HTMLElement>(selector: string) =>
    dialog.querySelector<E>(selector)!;
  const use = find<HTMLButtonElement>("#wardrobeUse");
  const wait = find(".lookWait");
  const retry = find<HTMLButtonElement>("#wardrobeRetry");
  const canvas = find<HTMLCanvasElement>("#wardrobeStage");
  const list = find(".lookCast");
  const skins = find(".lookSkins");
  const mission = find(".lookChallenge");
  const { game } = access;
  const detail = find(".lookDetail");
  const upgrade = find<HTMLButtonElement>(".lookDetail button");
  const tools = dialog.querySelectorAll<HTMLButtonElement>(".lookTools button");
  let draft = initial;
  let revision = 0,
    near = false,
    air = false,
    missionIndex = 0;
  let disposed = false;
  let portraits: ReturnType<typeof setTimeout> | undefined;
  // Showing an unlock activity or rotating a phone shortens both lists.
  // Scroll only a clipped selection, without moving the other column.
  function reveal(column: HTMLElement) {
    const selected = column.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (!selected || !column.clientHeight) return;
    const top = selected.offsetTop;
    const bottom = top + selected.offsetHeight;
    if (top < column.scrollTop || bottom > column.scrollTop + column.clientHeight)
      column.scrollTop = (top + bottom - column.clientHeight) / 2;
  }
  const resize = new ResizeObserver((entries) => {
    for (const { target } of entries) reveal(target as HTMLElement);
  });
  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(portraits);
    resize.disconnect();
    revision++;
    preview.dispose();
    delete dialog.dataset.quality;
    delete dialog.dataset.state;
    delete dialog.dataset.portraits;
    dialog.oncancel = dialog.onclose = null;
    dialog.close();
    dialog.replaceChildren();
  }
  function dismiss() {
    if (disposed) return;
    dispose();
    access.cancel();
  }
  dialog.oncancel = (e) => {
    e.preventDefault();
    dismiss();
  };
  dialog.onclose = () => {
    if (!dialog.open) dismiss();
  };
  find("#wardrobeClose").onclick = dismiss;
  find("#wardrobeSpin").onclick = () => preview.spin();
  const face = find("#wardrobeFace");
  const fly = find("#wardrobeFly");
  function reset(closeUp: boolean) {
    near = closeUp;
    face.setAttribute("aria-pressed", String(near));
    face.querySelector("span")!.textContent = near ? "全身" : "近看";
    preview.resetView(near ? "face" : "full");
  }
  face.onclick = () => reset(!near);
  fly.onclick = () => {
    air = !air;
    fly.setAttribute("aria-pressed", String(air));
    fly.querySelector("span")!.textContent = air ? "站立" : "试飞";
    reset(false);
    preview.setFlying(air);
  };
  function earned(id: Character) {
    return unlocked(id, game.experiences);
  }
  function needsStamps() {
    return draft.character === "changfeng" && draft.rewardFinish === 3 && access.stamps() < 3;
  }
  const count = cast.filter(earned).length;
  find(".lookProgress").textContent = `已解锁 ${count} / ${cast.length}`;
  for (const id of displayOrder) {
    const i = cast.indexOf(id);
    const b = document.createElement("button");
    b.dataset.character = id;
    const status = game.character === id ? "<em>使用中</em>" : earned(id) ? "" : lock;
    b.innerHTML = `<i aria-hidden="true" data-initial="${characters[id][0]}" style="background-position:${((i % 4) * 100) / 3}% ${Math.floor(i / 4) * 50}%"></i>
    <span><b>${characters[id]}</b><small>${titles[seriesOf[id]][0]}</small></span>${status}`;
    if (id === "ironman") b.querySelector("i")!.removeAttribute("style");
    b.onclick = () => {
      if (dialog.dataset.state === "saving" || id === draft.character) return;
      draft = previewLook(game, id);
      message = "";
      render();
    };
    list.append(b);
  }
  function confirmText() {
    find(".lookConfirm strong").textContent =
      message || characters[draft.character] + " · " + skinName(draft);
    find(".lookConfirm span").textContent = needsStamps()
      ? "木棉红需集齐 3 枚护照印章"
      : earned(draft.character)
        ? game.character === draft.character && skinIndex(game) === skinIndex(draft)
          ? "当前搭配"
          : "仅在点击使用后生效"
        : "可试穿，完成体验后使用";
    use.disabled = dialog.dataset.state !== "ready" || !earned(draft.character) || needsStamps();
    use.textContent =
      dialog.dataset.state === "saving"
        ? "穿戴中…"
        : !earned(draft.character) || needsStamps()
          ? "未解锁"
          : "使用";
  }
  function begin(step: Experience) {
    if (disposed || dialog.dataset.state === "saving") return;
    dispose();
    access.start(step, (success, error) => {
      if (success) access.record(step);
      const text = success
        ? earned(draft.character)
          ? "已解锁 " + pairs(seriesOf[draft.character])
          : "已完成 · " + (step.startsWith("fox") ? "第" + steps[step] + "处" : steps[step])
        : error;
      openWardrobe(access, draft, text);
    });
  }
  function challenges() {
    const current = seriesOf[draft.character];
    const tasks: readonly Experience[] = required[current];
    const total = tasks.length;
    const n = tasks.filter((step) => game.experiences.includes(step)).length;
    mission.hidden = !total;
    if (!total) return;
    mission.innerHTML = `<div class="lookMissionTitle"><strong>${titles[current][1]}</strong>
      <span>${n === total ? "已解锁" : current === "mech" ? "一起解锁" : "成对解锁"} · ${pairs(current)}</span><b>${n} / ${total}</b></div>
      <p>${draft.character === "ironman" && n === total ? "腾云时自动着甲，落地自动解除。按 T 或点着甲键切换形态。" : details[current]}</p><div class="lookTasks"></div>`;
    const track = find(".lookTasks");
    for (const [i, step] of tasks.entries()) {
      const b = document.createElement("button");
      b.dataset.experience = step;
      const done = game.experiences.includes(step);
      b.dataset.done = String(done);
      b.textContent =
        (done ? "✓ " : "") +
        (current === "fox" ? steps[step] : steps[step] + (done ? " · 重温" : "  ›"));
      if (current === "fox") {
        b.setAttribute("aria-label", "谜面" + steps[step] + (done ? " 已完成" : ""));
        b.setAttribute("aria-pressed", String(missionIndex === i));
        b.onclick = () => {
          missionIndex = i;
          challenges();
          find<HTMLButtonElement>(`[data-experience="${step}"]`).focus();
        };
      } else b.onclick = () => begin(step);
      track.append(b);
    }
    if (current === "fox") {
      const selected = tasks[missionIndex]!;
      find(".lookChallenge p").textContent = clues[missionIndex]!;
      const go = document.createElement("button");
      go.className = "lookFind";
      go.id = "wardrobeFind";
      go.textContent = game.experiences.includes(selected) ? "重温" : "去寻狐";
      go.onclick = () => begin(selected);
      track.append(go);
    }
  }
  function state(value: "loading" | "ready" | "saving" | "error", msg = "") {
    dialog.dataset.state = value;
    wait.hidden = value === "ready";
    retry.hidden = value !== "error";
    find(".lookWait span").textContent = msg;
    confirmText();
  }
  const preview = fitting(canvas, (status) => {
    if (disposed) return;
    const ready = status.state === "ready";
    // A quick second choice should not have to share its first response
    // with a 75 KB contact sheet. Keep names visible even if it fails.
    clearTimeout(portraits);
    if (status.state !== "loading" && !dialog.hasAttribute("data-portraits"))
      portraits = setTimeout(() => {
        dialog.dataset.portraits = "";
      }, 200);
    if (ready) dialog.dataset.quality = status.quality;
    else delete dialog.dataset.quality;
    for (const b of tools) b.disabled = !ready;
    detail.hidden = !ready || status.quality === "full";
    upgrade.hidden = !ready || !status.retry;
    find(".lookDetail span").textContent = ready ? (status.message ?? "") : "";
    // The player can claim an upgrade while we are still trying it on.
    // Keep the quality and retry controls current without ending that save.
    if (dialog.dataset.state !== "saving") state(status.state, ready ? "" : status.message);
  });
  retry.onclick = () => preview.retry();
  upgrade.onclick = () => preview.retry();
  function render() {
    const id = draft.character;
    const series = seriesOf[id];
    for (const b of list.querySelectorAll("button"))
      b.setAttribute("aria-pressed", String(b.dataset.character === id));
    find(".lookCaption span").textContent = role[id];
    find(".lookCaption h3").textContent = characters[id];
    skins.replaceChildren();
    for (const [i, name] of skinNames(id).entries()) {
      const colors = id === "changfeng" ? paint[i]! : (dyes[id][i] ?? suit);
      const b = document.createElement("button");
      b.dataset.skin = String(i);
      b.setAttribute("aria-pressed", String(i === skinIndex(draft)));
      b.innerHTML = `<i style="--primary:${colors[0]};--secondary:${colors[1]};--trim:${colors[2]}"></i><b>${name}</b>${id === "changfeng" && i === 3 && access.stamps() < 3 ? lock : ""}`;
      b.onclick = () => {
        if (dialog.dataset.state === "saving") return;
        message = "";
        setSkin(draft, i);
        for (const option of skins.querySelectorAll("button"))
          option.setAttribute("aria-pressed", String(b === option));
        reveal(skins);
        confirmText();
        preview.show(draft);
      };
      skins.append(b);
    }
    missionIndex = Math.max(
      0,
      required[series].findIndex((step) => !game.experiences.includes(step)),
    );
    challenges();
    reveal(list);
    reveal(skins);
    preview.show(draft);
  }
  use.onclick = async () => {
    if (use.disabled || !earned(draft.character) || needsStamps()) return;
    const token = ++revision;
    state("saving", "正在穿戴…");
    try {
      await access.prepare(draft.character, draft.outfit);
      if (token !== revision || !dialog.open || !earned(draft.character) || needsStamps()) return;
      dispose();
      access.wear(draft);
    } catch (error) {
      if (token === revision) {
        console.warn("Character unavailable", error);
        // A failed gameplay rig does not invalidate the working preview.
        message = "穿戴失败，已保留原搭配";
        state("ready");
      }
    }
  };
  dialog.showModal();
  render();
  resize.observe(list);
  resize.observe(skins);
}
