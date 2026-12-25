import type * as T from "three";
import type { CampusVisitors, Dress } from "./actors";
import type { CampusChat } from "./campus-chat";
import type { DirectoryDialog } from "./directory";
import { CampusLink, type Signal } from "./campus-link";
import { onlineControls } from "./controls";
import type { Motion, Peer } from "./social-protocol";
import "./online.css";

const captions = {
  xiangan: "厦门 · 翔安校区",
  zhangzhou: "漳州校区",
  malaysia: "马来西亚分校",
};

export type CampusOptions = {
  campus: keyof typeof captions;
  host: HTMLElement;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  read(): Motion;
  dress: Dress;
  travel(peer: Peer): void;
  notice(message: string): void;
  onDialog(open: boolean): void;
  invalidate(): void;
};

const round = (n: number) => Math.round(n * 100) / 100;
export function pose(
  p: { x: number; z: number },
  y: number,
  yaw: number,
  speed: number,
  mode: "walk" | "fly" | "landing" | "car" | "bike",
  suit: "lanyu" | "egret" = "lanyu",
): Motion {
  return {
    x: round(p.x),
    z: round(p.z),
    y: round(y),
    yaw: round(yaw),
    speed: round(speed),
    mode: mode === "walk" ? "foot" : mode === "fly" || mode === "landing" ? "flight" : mode,
    avatar: "lanyu",
    skin: suit === "egret" ? 3 : 0,
    electric: false,
  };
}

/** Mount once per game. Reuse its camera and scheduler. Overviews never create a session. */
export function connect(options: CampusOptions, meet?: string | null) {
  const { host, campus, invalidate, read } = options;
  const link = new CampusLink(receive, campus, meet);
  const hud = document.createElement("div");
  hud.className = "xmu-online";
  hud.dataset.campus = campus;
  hud.innerHTML = onlineControls;
  const button = hud.querySelector<HTMLButtonElement>("#onlineOpen")!;
  const chatButton = hud.querySelector<HTMLButtonElement>("#chatOpen")!;
  const badge = chatButton.querySelector("b")!;
  const caption = captions[campus];
  let chat: CampusChat | undefined;
  let panel: DirectoryDialog | undefined;
  let people: CampusVisitors | undefined;
  let loading = false;
  let available = true;
  let opening = false;

  host.append(hud);
  function unread() {
    badge.hidden = link.unread === 0;
    badge.textContent = String(link.unread);
  }
  function updatePlayers() {
    if (people) {
      people.update(link.peers);
      if (available) invalidate();
    } else if (available && !loading && link.peers.length) {
      loading = true;
      void import("./actors")
        .then(({ CampusVisitors }) => {
          people = new CampusVisitors(
            options.scene,
            options.camera,
            hud,
            options.dress,
            invalidate,
          );
          updatePlayers();
        })
        .catch(() => options.notice("同伴模型暂时不可用"))
        .finally(() => {
          loading = false;
        });
    }
  }
  function receive(m: Signal) {
    if (m.type === "steps" || m.type === "peers") updatePlayers();
    if (m.type === "steps") return;
    if (m.type === "hello" || m.type === "status" || m.type === "total") {
      button.classList.toggle("connected", link.connected);
      hud.classList.toggle("sync-paused", link.paused);
      const text = link.connected
        ? link.count + " 在线"
        : link.paused
          ? "暂停"
          : link.enabled
            ? "联机"
            : "单人";
      button.querySelector("span")!.textContent = text;
      button.title = (link.connected ? text : link.status) + " · 玩家与好友";
      button.setAttribute("aria-label", button.title);
      if (m.type === "hello" && available) link.moveWhenDue(read, performance.now(), true);
      if (m.type === "status") {
        updatePlayers();
        if (link.connected && available) link.moveWhenDue(read, performance.now());
      }
    }
    if (m.type === "chat" || m.type === "hello" || m.type === "status") unread();
    if (m.type === "note" && !panel?.isOpen) options.notice(m.text);
    panel?.update(m);
    chat?.update(m);
  }
  function canOpen() {
    return available && !!hud.getClientRects().length && !document.querySelector("dialog[open]");
  }
  async function open(page: "friends" | "chat") {
    if (opening || !canOpen()) return;
    opening = true;
    document.exitPointerLock?.();
    try {
      if (page === "chat") {
        const { CampusChat } = await import("./campus-chat");
        if (!canOpen()) return;
        chat ??= new CampusChat(link, caption);
        chat.show();
        unread();
      } else {
        const { DirectoryDialog } = await import("./directory");
        if (!canOpen()) return;
        panel ??= new DirectoryDialog(link, caption, read, options.travel);
        panel.show();
      }
      const dialog = document.querySelector<HTMLDialogElement>(
        "#campusChat[open],#campusPanel[open]",
      )!;
      // A game handles arrows, space and shortcuts at document/window level.
      // Preserve native text, IME, tab navigation and Escape inside the modal.
      dialog.onkeydown = dialog.onkeyup = (e) => e.stopPropagation();
      dialog.addEventListener("close", () => options.onDialog(false), { once: true });
      options.onDialog(true);
    } catch {
      options.notice("联机面板载入失败，请重试");
    } finally {
      opening = false;
    }
  }
  button.onclick = () => void open("friends");
  chatButton.onclick = () => void open("chat");
  window.addEventListener("keydown", (e) => {
    if (
      e.key !== "Enter" ||
      e.isComposing ||
      e.repeat ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.defaultPrevented ||
      (e.target instanceof HTMLElement &&
        e.target.closest("input,textarea,select,button,a,[contenteditable]")) ||
      !canOpen()
    )
      return;
    e.preventDefault();
    void open("chat");
  });
  link.start();
  return {
    // Keep the existing connection during an in-page map visit. Never attach
    // world-space labels to the survey camera or send map coordinates.
    show(value: boolean) {
      if (value === available) return;
      available = value;
      hud.hidden = !value;
      if (value) {
        updatePlayers();
        link.moveWhenDue(read, performance.now());
        invalidate();
      } else {
        link.cancelMove();
        people?.hide();
      }
    },
    frame(now: number, hide = false) {
      if (!available) return false;
      if (!hide) link.moveWhenDue(read, now);
      return people?.frame(now, hide, read()) ?? false;
    },
  };
}
