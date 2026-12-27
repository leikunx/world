import type { CampusLink } from "./campus-link";
import { cleanName, pageSize, type Person, type Peer, type Down } from "./social-protocol";
import "./directory.css";

export const el = <T extends keyof HTMLElementTagNameMap>(tag: T, text = "", cls = "") => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
export function button(title: string, action: () => void, cls = "") {
  const b = el("button", title, cls);
  b.type = "button";
  b.onclick = action;
  return b;
}
export function input(label: string, placeholder: string, max = 40) {
  const field = el("input");
  field.placeholder = placeholder;
  field.maxLength = max;
  field.setAttribute("aria-label", label);
  field.autocomplete = "off";
  return field;
}
export const group = (cls: string, ...children: HTMLElement[]) => {
  const box = el("div", "", cls);
  box.append(...children);
  return box;
};
export const hint = (copy: string) => el("small", copy);
export const label = (title: string, copy: string) => group("cp-label", el("b", title), hint(copy));
export const head = (text: string) => el("h3", text);
export const info = (msg: string) => el("p", msg, "cp-info");

const pageText = (offset: number, total: number, size: number) =>
  total ? offset + 1 + "–" + Math.min(offset + size, total) + " / " + total : "0";
const km = (d: number) => (d > 999 ? (d / 1000).toFixed(1) + " km" : Math.round(d) + " m");

export function pager(start: number, total: number, size: number, go: (n: number) => void) {
  const back = button("上一页", () => go(Math.max(0, start - size)));
  const next = button("下一页", () => go(start + size));
  back.disabled = start === 0;
  next.disabled = start + size >= total;
  return group("cp-inline pager", back, hint(pageText(start, total, size)), next);
}

export type DirectoryOptions = {
  position(): { x: number; z: number };
  travel(player: Peer): void;
  chat?(player: Person): void;
  notice(message: string): void;
  help?: string;
};
export class PlayerDirectory {
  private searchTimer?: number;
  private playerList?: Extract<Down, { type: "players" }>;
  private q = "";
  private offset = 0;
  constructor(
    private body: HTMLElement,
    private link: CampusLink,
    private options: DirectoryOptions,
  ) {}
  clear() {
    clearTimeout(this.searchTimer);
    this.playerList = undefined;
  }
  update(msg: Down | { type: "status" }) {
    switch (msg.type) {
      case "players":
        if (this.q !== msg.q || this.offset !== msg.offset) return;
        this.playerList = msg;
        this.directory();
        break;
      case "peers":
        this.directory();
        break;
      case "total":
        {
          const online = this.body.querySelector(".cp-total");
          if (online) online.textContent = this.link.count + " 人在线";
          if (this.playerList?.total !== this.link.count - 1 && !this.q) this.list();
        }
        break;
    }
  }
  private list() {
    if (this.link.connected) this.link.send({ type: "list", q: this.q, offset: this.offset });
  }
  render() {
    const { me, connected, enabled, status } = this.link;
    const total = el("b", connected ? this.link.count + " 人在线" : status, "cp-total");
    const toggle = button(enabled ? "切换单人" : "加入联机", () => this.link.toggle());
    const header = group("cp-inline", total, toggle);
    if (!connected && enabled && !this.link.paused)
      header.append(button("重新连接", () => void this.link.reconnect()));
    this.body.append(header);
    if (me && connected) {
      const name = input("玩家昵称", "输入昵称", 28);
      name.value = me.name;
      const save = () => {
        const value = cleanName(name.value);
        if (!value) return this.options.notice("请用 1–14 个汉字、字母或数字，可加空格、·、_、-");
        this.link.send({ type: "rename", name: value });
      };
      name.onkeydown = (e) => {
        if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) save();
      };
      this.body.append(
        group(
          "cp-inline",
          name,
          button("改名", save),
          button("邀请好友", () => void this.share(), "primary"),
        ),
      );
      const id = el("span", "我的 ID  " + me.id, "cp-id");
      this.body.append(group("cp-inline", id, hint("分享链接的访客会优先看到你")));
    }
    this.body.append(
      info(
        this.options.help ??
          "本校区玩家可以看到你的昵称、ID 和位置。互相可见的同伴可以聊天。切换单人后可独自漫游。",
      ),
    );
    if (connected) {
      const search = input("查找玩家", "搜索在线昵称或玩家 ID");
      search.type = "search";
      search.value = this.q;
      search.oninput = () => {
        this.offset = 0;
        this.q = search.value;
        this.playerList = undefined;
        clearTimeout(this.searchTimer);
        this.searchTimer = window.setTimeout(() => this.list(), 220);
        this.directory();
      };
      this.body.append(search);
    }
    this.body.append(el("div", "", "cp-directory"));
    this.playerList = undefined;
    this.directory();
    this.list();
  }
  private async share() {
    const url = this.link.url;
    try {
      if (navigator.share) {
        await navigator.share({ title: "厦园同行", text: "来厦大一起漫游吧", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      this.options.notice("邀请链接已复制");
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      const copy = input("邀请链接", "");
      copy.value = url;
      copy.readOnly = true;
      this.body.prepend(copy);
      copy.select();
    }
  }
  private player(p: Person) {
    const { friends, hidden, peers, inviter } = this.link;
    const peer = peers.find((a) => a.id === p.id);
    const isPin = friends.some((f) => f.id === p.id);
    const isHidden = hidden.some((f) => f.id === p.id);
    const a = this.options.position();
    const dist = peer ? " · " + km(Math.hypot(peer.x - a.x, peer.z - a.z)) : "";
    const row = group(
      "cp-row",
      label((inviter === p.id ? "邀请人 · " : "") + (peer?.name ?? p.name), p.id + dist),
    );
    if (peer && !isHidden && this.options.chat) {
      const name = row.querySelector("b")!;
      const open = button(name.textContent!, () => this.options.chat?.(p), "cp-chat-name");
      open.setAttribute("aria-label", "私聊 " + p.name);
      open.title = "私聊或打招呼";
      name.replaceWith(open);
    }
    const choose = (action: "pin" | "remove" | "show" | "hide") => {
      const error = this.link.choose(p, action);
      if (error) return this.options.notice(error);
      this.directory();
    };
    // Movement packets replace the pose without rebuilding the directory.
    // Resolve it on click, so a moving friend is still at the destination.
    if (peer)
      row.append(
        button(
          "去找 TA",
          () => {
            const latest = this.link.peers.find((a) => a.id === p.id);
            if (latest) this.options.travel(latest);
            else this.options.notice("伙伴已离开");
          },
          "primary",
        ),
      );
    if (isHidden) row.append(button("恢复显示", () => choose("show")));
    else
      row.append(
        button(
          isPin ? "取消固定" : "固定",
          () => choose(isPin ? "remove" : "pin"),
          isPin ? "pinned" : "",
        ),
        button("隐藏", () => choose("hide")),
      );
    return row;
  }
  private directory() {
    const box = this.body.querySelector(".cp-directory");
    if (!box) return;
    const { friends, hidden, peers, inviter, connected } = this.link;
    const list = this.playerList;
    box.replaceChildren();
    const group = (title: string, people: Person[], message: string) => {
      box.append(head(title));
      if (!people.length) box.append(hint(message));
      for (const p of people) box.append(this.player(p));
    };
    if (this.q && connected)
      group("搜索结果", list?.people ?? [], list ? "没有匹配的在线玩家" : "正在查找…");
    else {
      if (connected)
        group("画面中的伙伴  " + peers.length + " / 10", peers, "附近暂无其他玩家，试试邀请好友");
      const others = friends.filter((f) => !peers.some((p) => p.id === f.id));
      if (others.length) group("固定名单 · 当前不可见", others, "");
      if (
        inviter &&
        !hidden.some((p) => p.id === inviter) &&
        !peers.some((p) => p.id === inviter) &&
        !friends.some((p) => p.id === inviter)
      )
        box.append(this.player({ id: inviter, name: "等待上线" }));
      if (inviter && friends.length >= 10)
        box.append(info("邀请人在线时优先占一席，原固定名单保留。"));
      if (hidden.length) group("已隐藏", hidden, "");
      if (connected)
        group(
          "在线玩家 · 固定 " + friends.length + " / 10",
          list?.people.filter(
            (p) =>
              !peers.some((a) => a.id === p.id) &&
              !hidden.some((a) => a.id === p.id) &&
              !friends.some((a) => a.id === p.id),
          ) ?? [],
          list ? "本页没有其他玩家" : "正在查找…",
        );
    }
    if (list && (list.total > pageSize || list.offset))
      box.append(
        pager(this.offset, list.total, pageSize, (n) => {
          this.offset = n;
          this.list();
        }),
      );
  }
}

// The three campuses without Siming's stamp tabs use a standalone dialog.
export class DirectoryDialog {
  private dialog = el("dialog");
  private body = el("section");
  private alert = el("output");
  private timeout?: number;
  private players: PlayerDirectory;

  constructor(
    link: CampusLink,
    caption: string,
    position: DirectoryOptions["position"],
    travel: DirectoryOptions["travel"],
  ) {
    const d = this.dialog;
    d.id = "campusPanel";
    d.className = "cp-standalone";
    d.setAttribute("aria-label", "厦园同行");
    const close = button("×", () => d.close(), "cp-close");
    close.setAttribute("aria-label", "关闭厦园同行");
    this.alert.hidden = true;
    this.alert.setAttribute("role", "status");
    d.append(
      group("cp-title", el("strong", "厦园同行"), el("span", caption), close),
      this.body,
      this.alert,
    );
    this.players = new PlayerDirectory(this.body, link, {
      position,
      notice: (text) => this.notice(text),
      travel: (p) => {
        d.close();
        travel(p);
      },
    });
    d.addEventListener("close", () => {
      this.players.clear();
      this.alert.hidden = true;
    });
    document.body.append(d);
  }
  get isOpen() {
    return this.dialog.open;
  }
  private notice(text: string) {
    this.alert.hidden = false;
    this.alert.textContent = text;
    clearTimeout(this.timeout);
    this.timeout = window.setTimeout(() => (this.alert.hidden = true), 3000);
  }
  private render() {
    this.body.replaceChildren();
    this.players.render();
  }
  show() {
    this.render();
    this.body.scrollTop = 0;
    this.dialog.showModal();
  }
  update(m: Down | { type: "status" }) {
    if (!this.isOpen) return;
    if (m.type === "hello" || m.type === "status") this.render();
    if (m.type === "note") this.notice(m.text);
    if (m.type === "name") this.notice("昵称已更新");
    this.players.update(m);
  }
}
