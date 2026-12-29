import { isSaveData, type SaveData, type SaveRecord } from "../../../../backend-service/save";
import { lakeFlight } from "./lake-flight";
import type { Game } from "./game";
import { guestOuting, loginKey, loginMarker } from "./account-state";

export const saveKey = "world-xmu:save:v1";
// The shareable lake link is a per-tab outing. A refresh for a graphics
// change can resume it without replacing the regular campus save.
const previewKey = "world-xmu:furong-preview:v1";

const unavailable = "本机存储不可用，当前进度未保存。请检查浏览器的存储权限或可用空间。";

// Keep the exact value we read. Even two tabs that start at revision zero
// must not silently overwrite one another on visibilitychange or pagehide.
export function localSave() {
  const preview = guestOuting();
  if (!preview && window.simingAccount) {
    const { revision, state } = window.simingAccount;
    return { raw: null, revision, state };
  }
  const startFlight = () => lakeFlight(undefined, innerWidth / innerHeight);
  let raw: string | null;
  try {
    raw = preview ? sessionStorage.getItem(previewKey) : localStorage.getItem(saveKey);
    if (
      preview &&
      (!raw ||
        (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)
          ?.type !== "reload")
    )
      return { raw, revision: 0, state: startFlight() };
  } catch {
    // A blocked store must not change the destination or fall through
    // to the player's ordinary save. Continue without writes.
    return { error: unavailable, state: preview ? startFlight() : undefined };
  }
  if (raw === null) return { raw, revision: 0, state: null };
  try {
    const record: SaveRecord = JSON.parse(raw);
    if (Number.isSafeInteger(record.revision) && record.revision > 0 && isSaveData(record.state))
      return { raw, revision: record.revision, state: record.state };
  } catch {
    // Keep unrecognized data intact, including saves from a newer release.
  }
  return {
    error: "无法读取本机存档，已停止自动保存，原存档保持不变。",
    state: preview ? startFlight() : undefined,
  };
}

function confirmImport() {
  const dialog = document.querySelector<HTMLDialogElement>("#returning")!;
  dialog.returnValue = "";
  return new Promise<boolean>((resolve) => {
    dialog.onclose = () => resolve(dialog.returnValue === "restore");
    document.getElementById("restore")!.onclick = () => dialog.close("restore");
    document.getElementById("guest")!.onclick = () => dialog.close("guest");
    dialog.showModal();
  });
}

export type SaveAccess = {
  pause?: (inactive: boolean) => void;
  unavailable?: (message?: string) => void;
  resume?: (current?: () => boolean) => Promise<void>;
};

export async function connectSaves(
  game: Game,
  prepare: (save: SaveData) => Promise<void>,
  record = localSave(),
  // Temporary outings own a separate position. Even a pagehide during
  // a timed run must save the traveller left behind in free roam.
  snapshot = () => game.snapshot(),
  access?: SaveAccess,
) {
  const button = document.querySelector<HTMLButtonElement>("#save")!;
  const legacy = document.querySelector<HTMLButtonElement>("#importSave")!;
  const account = document.querySelector<HTMLButtonElement>("#accountOpen")!;
  const status = document.querySelector<HTMLElement>("#saveStatus")!;
  const preview = guestOuting();
  account.hidden = preview;
  const identity = window.simingAccount?.context ?? loginMarker();
  function checkIdentity() {
    if (!preview && loginMarker() !== identity) location.reload();
  }
  window.addEventListener("storage", (e) => {
    if (e.key === loginKey || e.key === null) checkIdentity();
  });
  window.addEventListener("pageshow", checkIdentity);
  checkIdentity();
  if (record.state) {
    // A missing surface is a startup failure. Let the player refresh before
    // showing a different location or enabling any writes to the save.
    await prepare(record.state);
    try {
      game.restore(record.state);
      status.textContent = "已读取本机进度 · 自动保存已开启";
    } catch {
      status.textContent = "无法载入存档所在场景，请刷新重试。原存档保持不变。";
      return () => {};
    }
  } else status.textContent = "进度自动保存在此浏览器中";

  const showError = () => {
    status.textContent = "账号面板载入失败，请联网后重试。";
  };
  if (window.simingAccount && !preview) {
    legacy.hidden = true;
    const { connectCloud } = await import("./cloud-saves");
    const cloud = connectCloud(
      window.simingAccount,
      snapshot,
      status,
      button,
      account,
      game,
      prepare,
      access ?? {},
    );
    account.onclick = () =>
      void import("./account-panel").then(({ manage }) => manage(cloud)).catch(showError);
    return cloud.tick;
  }
  if (!preview) {
    account.disabled = false;
    account.onclick = () =>
      void import("./account-panel")
        .then(({ signIn }) => signIn(record.error || conflict ? undefined : snapshot))
        .catch(showError);
  }
  let conflict = false;
  if (record.error !== undefined) {
    status.textContent = record.error;
    return () => {};
  }
  const key = preview ? previewKey : saveKey;
  const storage = preview ? sessionStorage : localStorage;
  let { raw, revision } = record;
  if (preview) status.textContent = "湖上试玩 · 进度仅保留在此标签页";
  // A second navigation to the link starts a new outing. Save its starting
  // pose on pagehide even if the pilot did not move before refreshing.
  let previous = preview && raw && revision === 0 ? "" : JSON.stringify(game.snapshot());
  // There is a playable frame before the social chunk arrives. Do not
  // briefly enable Save or a pagehide write before the first hello.
  let paused = !!(access && !preview && navigator.onLine);
  let inactive = false;
  function stop() {
    conflict = button.disabled = legacy.disabled = true;
    status.textContent = "另一个页面已更改本机存档，请刷新读取。当前进度未覆盖它。";
  }

  function write(state: SaveData, force = false) {
    if (paused || conflict) return false;
    const data = JSON.stringify(state);
    if (!force && previous === data) return false;
    if (!isSaveData(state)) {
      status.textContent = "当前进度无效，未覆盖上次存档。";
      return false;
    }
    try {
      if (storage.getItem(key) !== raw) {
        stop();
        return false;
      }
      const next = JSON.stringify({ revision: revision + 1, state });
      storage.setItem(key, next);
      raw = next;
      revision++;
      previous = data;
      status.textContent = preview
        ? "湖上试玩 · 已保存在此标签页"
        : "进度已保存到本机 · " + new Date().toLocaleTimeString();
      return true;
    } catch {
      status.textContent = unavailable;
      return false;
    }
  }
  button.disabled = paused;
  legacy.disabled = paused || preview;
  button.onclick = () => write(snapshot(), true);
  // Older saves are scoped to an HttpOnly /api cookie. Only an explicit
  // import reads that API. Guest autosaves never leave the device.
  legacy.onclick = async () => {
    legacy.disabled = true;
    status.textContent = "正在查找旧存档…";
    try {
      const res = await fetch("/api/save", {
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw Error("load");
      const { state, revision }: SaveRecord = await res.json();
      if (revision === 0 && state === null) {
        status.textContent = "此浏览器没有旧版存档。";
        return;
      }
      if (!Number.isSafeInteger(revision) || revision < 1 || !isSaveData(state))
        throw Error("invalid");
      await prepare(state);
      if (conflict) return;
      if (
        !document.querySelector("#menu[open]") ||
        document.querySelector("dialog[open]:not(#menu)")
      ) {
        status.textContent = "导入已取消，本机进度保持不变。";
        return;
      }
      if (!(await confirmImport())) {
        status.textContent = "已取消导入，本机进度保持不变。";
        return;
      }
      if (!write(state, true)) return;
      game.restore(state);
      status.textContent = "已将旧存档导入本机 · 自动保存已开启";
      document.querySelector<HTMLDialogElement>("#menu")!.close();
    } catch {
      status.textContent = "旧存档导入失败，请稍后重试。";
    } finally {
      legacy.disabled = paused || conflict;
    }
  };
  if (access && !preview) {
    access.unavailable = (message) => {
      if (paused && !inactive)
        status.textContent = message ?? "联机模块未能加载，暂不覆盖本机进度。请刷新后重试。";
    };
    access.pause = (away) => {
      paused = button.disabled = legacy.disabled = true;
      inactive = away;
      if (away) status.textContent = "本页已暂停，未覆盖本机进度。";
    };
    access.resume = async (current = () => true) => {
      const latest = localSave();
      if (!paused && !conflict && latest.raw === raw) return;
      paused = button.disabled = legacy.disabled = true;
      try {
        if (latest.error !== undefined) return stop();
        if (latest.raw !== raw || inactive) {
          // Foreground play always starts from the most recent local save.
          if (!latest.state && raw !== null) return stop();
          if (latest.state) {
            await prepare(latest.state);
            // A third page can start while the new location is loading.
            if (!current()) return;
            if (storage.getItem(key) !== latest.raw) return stop();
            game.restore(latest.state);
          }
          raw = latest.raw;
          revision = latest.revision;
          previous = JSON.stringify(game.snapshot());
          status.textContent = "已读取本机进度 · 自动保存已开启";
        }
        conflict = paused = inactive = button.disabled = legacy.disabled = false;
      } catch {
        if (current()) stop();
      }
    };
  }
  window.addEventListener("storage", (e) => {
    if (
      paused ||
      e.storageArea !== storage ||
      (e.key !== key && e.key !== null) ||
      e.newValue === raw
    )
      return;
    try {
      if (storage.getItem(key) === raw) return;
    } catch {
      /* Stop rather than overwrite an inaccessible record. */
    }
    stop();
  });
  return observeLocalChanges(game, snapshot, write);
}

// Guest recovery is local only. This clock never schedules a cloud write.
function observeLocalChanges(
  game: Game,
  snapshot: () => SaveData,
  write: (state: SaveData, force?: boolean) => boolean,
) {
  const save = () => write(snapshot());
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
  });
  let next = 0,
    relocations = game.relocations,
    driving = game.driving,
    carModel = game.carModel,
    character = game.character,
    outfit = game.outfit,
    styles = game.styles,
    steps = game.experiences.length,
    mechSkin = game.mechSkin,
    count = game.visited.size;
  return (time: number, pause = false, requireSave = false) => {
    if (requireSave) return write(snapshot(), true);
    if (
      !pause &&
      time < next &&
      driving === game.driving &&
      carModel === game.carModel &&
      character === game.character &&
      outfit === game.outfit &&
      styles === game.styles &&
      steps === game.experiences.length &&
      mechSkin === game.mechSkin &&
      count === game.visited.size &&
      relocations === game.relocations
    )
      return;
    next = time + 3;
    relocations = game.relocations;
    driving = game.driving;
    carModel = game.carModel;
    character = game.character;
    outfit = game.outfit;
    styles = game.styles;
    steps = game.experiences.length;
    mechSkin = game.mechSkin;
    count = game.visited.size;
    save();
  };
}
