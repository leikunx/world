import type { Account, Progress } from "../../../../backend-service/accounts";
import { isSaveData, type SaveData } from "../../../../backend-service/save";
import { AccountError, accountRequest, isAccount } from "./account-api";
import { checkpoints } from "./checkpoints";
import type { Game } from "./game";
import type { SaveAccess } from "./persistence";
import { loginKey, loginMarker } from "./account-state";

type Pending = Progress & { revision: number };
type Conflict = { revision: number; updated: number };
const pendingKey = (account: Account) => "world-xmu:pending:" + account.scope;

function pack({ state, nickname, passport }: Progress) {
  const { marks, title, color, paddle } = passport;
  return { state, nickname, passport: { marks, title, color, paddle } };
}

// Only a browser with a login marker downloads an account. Resolve the correct
// starting pose before the launcher selects a character, vehicle and map tile.
export async function resume() {
  const start = window.resumeSiming!;
  const marker = loginMarker();
  function changed() {
    if (loginMarker() === marker) return false;
    // A different tab finished signing in or out while this read was in flight.
    // Restart without displaying its predecessor or recreating its login marker.
    location.reload();
    return true;
  }
  try {
    const account = await accountRequest("");
    if (changed()) return false;
    if (!isAccount(account)) throw Error("Unsupported save");
    if (marker !== account.context) throw new AccountError("登录已改变", 401);
    // A pending offline copy is never a source for a new game. The player
    // can review it independently, without overwriting the last cloud save.
    window.simingAccount = account;
  } catch (error) {
    if (changed()) return false;
    if (error instanceof AccountError && error.status === 401) {
      localStorage.removeItem(loginKey);
      start("登录已过期。请登录续玩，或继续本机游客进度。");
      return true;
    }
    const retry = document.getElementById("retryStartup")!;
    document.getElementById("loadMessage")!.textContent = "暂时无法读取云存档";
    retry.hidden = false;
    retry.onclick = () => location.reload();
    const solo = document.createElement("button");
    solo.textContent = "先玩游客进度";
    document.getElementById("startup")!.after(solo);
    await new Promise<void>((resolve) => {
      solo.onclick = () => resolve();
    });
    solo.remove();
    retry.hidden = true;
    if (changed()) return false;
    start("本次仅游玩游客进度，账号存档保持不变。");
    return true;
  }
  start();
  return true;
}

export type Cloud = ReturnType<typeof connectCloud>;
export function connectCloud(
  account: Account,
  snapshot: () => SaveData,
  status: HTMLElement,
  button: HTMLButtonElement,
  open: HTMLButtonElement,
  game: Game,
  prepare: (save: SaveData) => Promise<void>,
  access: SaveAccess,
) {
  const key = pendingKey(account);
  const current = () => loginMarker() === account.context;
  // An offline copy can be reviewed from the account panel, but never wins
  // by timestamp, storage notification or simply opening another tab.
  let draft: Pending | undefined;
  let queuedDraft: Pending | undefined;
  let pending: Pending | undefined;
  let conflict: Conflict | undefined;
  let turn = 0,
    epoch = 0;
  let suspended = false,
    frozen = false;
  let timer: number | undefined;
  let working: Promise<void> | undefined;
  let entering: Promise<void> | undefined;
  let request: AbortController | undefined;
  let baseline = JSON.stringify(pack({ ...account, state: snapshot() }));
  const watch = checkpoints(game, (immediate) => write(snapshot(), immediate));
  const active = () => !!turn && !suspended && !frozen && current();
  function notify(text: string, warning = false) {
    status.textContent = text;
    open.textContent = conflict
      ? "选择要保留的进度"
      : warning || draft
        ? "账号 · 查看同步状态"
        : "我的账号 · " + account.nickname;
    open.toggleAttribute("data-warning", !!(warning || draft));
  }
  function clearDraft(entry: Pending) {
    try {
      if (localStorage.getItem(key) === JSON.stringify(entry)) localStorage.removeItem(key);
    } catch {
      /* Never clear an unreadable copy. */
    }
    if (draft === entry) draft = undefined;
    if (queuedDraft === entry) queuedDraft = undefined;
  }
  function loadDraft() {
    draft = queuedDraft = undefined;
    try {
      const text = localStorage.getItem(key);
      if (!text) return;
      const item: Pending = JSON.parse(text);
      if (
        !isSaveData(item.state) ||
        !Number.isSafeInteger(item.revision) ||
        item.revision < 1 ||
        typeof item.nickname !== "string" ||
        !Array.isArray(item.passport?.marks)
      )
        return;
      if (JSON.stringify(pack(item)) === JSON.stringify(pack(account))) clearDraft(item);
      else draft = item;
    } catch {
      /* The verified server record is still playable. */
    }
  }
  function keep(entry: Pending) {
    if (!active()) return;
    try {
      localStorage.setItem(key, JSON.stringify(entry));
      draft = queuedDraft = entry;
      notify("进度暂存在本机，网络恢复后可继续同步。", true);
    } catch {
      notify("本机存储不可用，进度未保存。请腾出空间后重试。", true);
    }
  }
  function suspend(away: boolean) {
    epoch++;
    clearTimeout(timer);
    timer = undefined;
    request?.abort();
    request = undefined;
    entering = working = undefined;
    suspended = away;
    turn = 0;
    pending = conflict = undefined;
    button.disabled = open.disabled = true;
    if (away) notify("本页已暂停，未覆盖云端进度。");
  }
  function stop(message: string) {
    suspend(false);
    frozen = true;
    open.disabled = false;
    notify(message, true);
  }
  async function claim(valid: () => boolean, reload: boolean) {
    const ticket = ++epoch;
    request = new AbortController();
    const live = () => ticket === epoch && valid() && current() && !suspended && !frozen;
    try {
      // The launcher already fetched the initial save. Check its revision on
      // entry and fetch the whole record on each actual return to the game.
      const data = await accountRequest(
        "/play",
        { context: account.context, ...(!reload && { revision: account.revision }) },
        request.signal,
      );
      if (!live()) return;
      if (!Number.isSafeInteger(data.turn) || data.turn <= 0) throw Error("Missing play turn");
      if (data.account !== undefined) {
        const newer = data.account;
        if (
          !isAccount(newer) ||
          newer.context !== account.context ||
          newer.scope !== account.scope ||
          newer.revision !== data.revision
        )
          throw Error("Account changed");
        await prepare(newer.state);
        if (!live()) return;
        game.restore(newer.state);
        Object.assign(account, newer);
        window.dispatchEvent(new Event("siming-restored"));
        watch.reset();
        baseline = JSON.stringify(pack({ ...account, state: snapshot() }));
      } else if (reload || data.revision !== account.revision) throw Error("Missing save");
      // On first admission with an unchanged revision, keep the launcher's
      // baseline. The player may already have entered a venue from a tour.
      turn = data.turn;
      loadDraft();
      // A meal dialog can pause drawing before the first play response.
      // Check the pending action once, without waiting for another frame.
      if (data.account === undefined) watch.tick(0);
      button.disabled = open.disabled = false;
      notify(
        draft
          ? "已读取云端进度 · 本机另有未同步的进度，可在账号中查看。"
          : "已读取云端进度 · 到达地标或完成关键操作时自动保存",
      );
    } catch (error) {
      if (!live()) return;
      if (error instanceof AccountError && [401, 409].includes(error.status))
        return stop(error.message);
      open.disabled = false;
      notify("暂时无法读取云端进度，已暂停写入。请联网后重试。", true);
    }
  }
  let played = false;
  let admitted = false;
  let tried = false;
  function resume(valid = () => true) {
    if (!admitted || !valid() || !current() || frozen || document.hidden) return Promise.resolve();
    if (entering) return entering;
    if (active()) return Promise.resolve();
    suspended = false;
    // After a failed entry, local movements were never confirmed. Even
    // the same revision must restore the full saved pose on the next entry.
    const job = claim(valid, tried).then(() => {
      if (active()) played = true;
    });
    tried = true;
    entering = job;
    void job.finally(() => {
      if (entering === job) entering = undefined;
    });
    return job;
  }
  access.unavailable = (message) => {
    if (!active() && !suspended) {
      // Keep the account status accessible even during a failed online join.
      open.disabled = false;
      notify(message ?? "联机模块未能加载，暂不覆盖云端进度。请刷新后重试。", true);
    }
  };
  access.pause = (away) => {
    admitted = false;
    suspend(away);
  };
  access.resume = (valid = () => true) => {
    if (!valid()) return Promise.resolve();
    admitted = true;
    return resume(valid);
  };
  async function drain() {
    const writer = turn;
    const live = () => active() && writer === turn;
    while (live() && pending && !conflict) {
      const item = pending;
      if (!navigator.onLine) return keep(item);
      try {
        notify("正在同步进度…");
        const saved = await accountRequest("/save", {
          ...item,
          context: account.context,
          turn: writer,
        });
        if (!live()) return;
        if (
          !Number.isSafeInteger(saved.revision) ||
          saved.revision < item.revision ||
          !Number.isFinite(saved.updated)
        )
          throw Error("Invalid save acknowledgement");
        account.revision = saved.revision;
        account.updated = saved.updated;
        account.state = item.state;
        if (pending === item) {
          pending = undefined;
          // A later successful checkpoint includes the failed change. Clear
          // only our own exact local copy, never a different page's draft.
          if (queuedDraft) clearDraft(queuedDraft);
        } else if (pending) pending = { ...pending, revision: saved.revision };
        notify("已同步到云端 · " + new Date(saved.updated).toLocaleTimeString());
      } catch (error) {
        if (!live()) return;
        if (error instanceof AccountError) {
          if (error.status === 409 && !error.revision) {
            // A different foreground page has claimed the same revision.
            suspend(false);
            notify("本页已暂停，切回时会读取最新云端进度。", true);
            return;
          }
          if (error.status === 401) return stop(error.message);
          if (error.status === 409 && error.revision && error.updated) {
            keep(pending!);
            conflict = { revision: error.revision, updated: error.updated };
            notify("另一台设备有新进度，已暂停同步。请选择要保留的版本。", true);
            return;
          }
          if (error.status < 500 && error.status !== 429) {
            keep(pending!);
            notify(error.message, true);
            return;
          }
        }
        // No repeating save timer. Retry on online, a new checkpoint or
        // an explicit save so an idle disconnected tab never polls.
        keep(pending!);
        return;
      }
    }
  }
  function sync() {
    clearTimeout(timer);
    timer = undefined;
    if (working) return working;
    if (!pending || !active() || conflict) return Promise.resolve();
    const job = drain();
    working = job;
    void job.finally(() => {
      if (working === job) working = undefined;
    });
    return job;
  }
  function write(state: SaveData, immediate = false) {
    if (!active() || conflict) return false;
    if (!isSaveData(state)) {
      notify("当前进度无效，云存档保持不变。", true);
      return false;
    }
    const next = pack({ state, nickname: account.nickname, passport: account.passport });
    const text = JSON.stringify(next);
    if (text !== baseline) {
      pending = { ...next, revision: account.revision };
      baseline = text;
    }
    if (!pending) return true;
    if (!navigator.onLine) keep(pending);
    else if (immediate) void sync();
    else if (timer === undefined && !working) {
      // One short window per event burst. Never take a later position just
      // because the player has kept walking since reaching a landmark.
      timer = window.setTimeout(() => void sync(), 600);
    }
    return true;
  }
  async function flush(checkRemote = false) {
    if (!active() && !frozen && !suspended) await resume();
    if (!write(snapshot(), true)) return false;
    if (working) await working;
    if (pending || conflict || !active()) return false;
    if (!checkRemote) return true;
    const start = turn;
    try {
      const remote = await accountRequest("");
      if (!active() || start !== turn || pending) return false;
      if (!isAccount(remote) || remote.context !== account.context) throw Error("Invalid save");
      if (remote.revision !== account.revision) {
        suspend(false);
        await resume();
        return active();
      }
      notify("已同步到云端 · " + new Date(remote.updated).toLocaleTimeString());
      return true;
    } catch (error) {
      if (error instanceof AccountError && error.status === 401) stop(error.message);
      else notify("无法核对云端，请联网后重试。", true);
      return false;
    }
  }
  button.disabled = open.disabled = true;
  button.onclick = () => void flush(true);
  notify("正在读取最近的云端进度…");
  window.addEventListener("siming-progress", () => write(snapshot()));
  window.addEventListener("online", () => {
    if (!suspended && !document.hidden && turn) void sync();
  });
  const leave = () => {
    if (!active()) return;
    // A just-failed upload should not be retried by both visibilitychange
    // and pagehide. Preserve the newer local pose until the network returns.
    if (pending && pending === draft && !working) {
      const state = snapshot();
      if (isSaveData(state)) {
        const next = pack({ state, nickname: account.nickname, passport: account.passport });
        if (JSON.stringify(next) !== baseline) {
          baseline = JSON.stringify(next);
          pending = { ...next, revision: account.revision };
          keep(pending);
        }
      }
      return;
    }
    write(snapshot(), true);
  };
  window.addEventListener("pagehide", () => {
    leave();
    if (pending && pending !== draft && active()) keep(pending);
  });
  let hidden = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hidden = true;
      leave();
    } else if (hidden) {
      hidden = false;
      // A displaced multiplayer page must first receive a fresh hello.
      // A still-connected or solo player can refresh directly.
      if (suspended || frozen || entering || !navigator.onLine) return;
      if (pending) {
        void sync();
        return;
      }
      if (played) {
        suspend(false);
        void resume();
      }
    }
  });
  return {
    account,
    // Wait for save ownership before consuming a checkpoint. No polling or
    // storage reads while waiting for the initial hello or a tab to resume.
    tick: (...args: Parameters<typeof watch.tick>) => (turn ? watch.tick(...args) : false),
    status: () => status.textContent ?? "",
    conflict: () => conflict,
    draft: () => (draft && !pending ? draft : undefined),
    frozen: () => frozen || !admitted,
    flush,
    async replaceRemote(expected: number) {
      const copy = conflict ? pending : draft;
      if (!active() || !copy || working || expected !== (conflict?.revision ?? account.revision))
        return false;
      conflict = undefined;
      pending = { ...copy, revision: expected };
      await sync();
      if (!active() || pending || conflict) return false;
      clearDraft(copy);
      suspend(false);
      location.reload();
      return true;
    },
    async loadRemote() {
      if (working) await working;
      if (!active()) return false;
      const remote = await accountRequest("");
      if (!isAccount(remote) || remote.context !== account.context || !active()) return false;
      if (draft) clearDraft(draft);
      suspend(false);
      location.reload();
      return true;
    },
    async signOut() {
      if (!(await flush())) return false;
      await accountRequest("/logout", { context: account.context });
      suspend(false);
      if (current()) {
        localStorage.removeItem("siming.campus.v1." + account.context);
        sessionStorage.removeItem("siming.friend." + account.context);
        localStorage.removeItem(loginKey);
      }
      location.reload();
      return true;
    },
  };
}
