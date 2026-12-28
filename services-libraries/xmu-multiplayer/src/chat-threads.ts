import type { CampusLink } from "./campus-link";
import type { Person, ChatLine } from "./social-protocol";

export type ChatOptions = {
  onChange(): void;
  audioEnabled(): boolean;
  enableAudio(): Promise<boolean>;
};
export function receiptLabel(label: HTMLElement, { direct, delivered, viewed }: ChatLine) {
  label.className = "cc-receipt";
  label.dataset.state = viewed ? "viewed" : delivered ? "delivered" : "sent";
  label.textContent = direct
    ? viewed
      ? "✓✓ 已查看"
      : delivered
        ? "✓✓ 已送达"
        : "✓ 已发送"
    : (delivered ? "已送达 " + delivered + " 人" : "") +
      (viewed ? " · 已查看 " + viewed + " 人" : "");
}

function control(text: string, action: () => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.onclick = action;
  return button;
}

/** Contacts and preferences are only built on the enhanced chat route. */
export class ChatThreads {
  private bar = document.createElement("div");
  private menu = document.createElement("div");
  private prefs: HTMLButtonElement;
  private last = "";
  private readTimer?: number;
  private nextUnread?: ChatLine;
  readonly wave: HTMLButtonElement;
  readonly newer: HTMLButtonElement;
  constructor(
    private link: CampusLink,
    private dialog: HTMLDialogElement,
    private log: HTMLElement,
    private options: ChatOptions,
    private choose: (peer?: Person) => void,
    greet: () => void,
  ) {
    dialog.classList.add("cc-threads");
    this.bar.className = "cc-channels";
    this.bar.setAttribute("aria-label", "选择会话");
    this.bar.setAttribute("role", "group");
    const audience = dialog.querySelector(".cc-audience")!;
    this.wave = control("👋 打招呼", greet);
    this.wave.className = "cc-wave";
    this.wave.hidden = true;
    this.wave.title = "挥手并发送输入的内容，留空则发送默认问候";
    audience.append(this.wave);
    this.newer = control("有新消息 ↓", () => {
      if (this.nextUnread) return this.choose(this.nextUnread.direct?.peer);
      log.scrollTop = log.scrollHeight;
      this.newer.hidden = true;
    });
    this.newer.className = "cc-new";
    this.newer.hidden = true;
    dialog.querySelector(".cc-state")!.prepend(this.newer);
    this.menu.className = "cc-prefs";
    this.menu.hidden = true;
    this.prefs = control("设置", () => {
      this.menu.hidden = !this.menu.hidden;
      this.prefs.setAttribute("aria-expanded", String(!this.menu.hidden));
      if (!this.menu.hidden) {
        dialog.querySelector("input")?.blur();
        refresh();
      }
      this.schedule();
    });
    this.prefs.className = "cc-settings";
    this.prefs.setAttribute("aria-label", "聊天设置");
    this.prefs.setAttribute("aria-expanded", "false");
    const sound = control("", async () => {
      if (link.chime && options.audioEnabled()) link.chatPreference("chime", false);
      else {
        const on = options.audioEnabled() || (await options.enableAudio());
        link.chatPreference("chime", on);
        if (!on) sound.title = "音效暂时不可用";
      }
      refresh();
    });
    const views = control("", () => {
      link.chatPreference("shareViews", !link.shareViews);
      refresh();
    });
    sound.setAttribute("aria-label", "消息提示音");
    views.setAttribute("aria-label", "发送已查看回执");
    const help = document.createElement("small");
    help.textContent = "开启后会告诉对方你查看了新消息。公开聊天只显示人数。";
    const refresh = () => {
      const audio = options.audioEnabled();
      sound.textContent = audio ? "提示音 · " + (link.chime ? "开" : "关") : "开启游戏音效和提示音";
      sound.setAttribute("aria-pressed", String(audio && link.chime));
      views.textContent = "已查看回执 · " + (link.shareViews ? "开" : "关");
      views.setAttribute("aria-pressed", String(link.shareViews));
    };
    this.menu.append(sound, views, help);
    dialog.querySelector(".cc-mute")!.before(this.prefs);
    audience.before(this.menu, this.bar);
    this.log.addEventListener("scroll", this.schedule);
  }
  open() {
    window.addEventListener("focus", this.schedule);
    window.addEventListener("blur", this.cancel);
  }
  close() {
    this.menu.hidden = true;
    this.prefs.setAttribute("aria-expanded", "false");
    this.newer.hidden = true;
    window.removeEventListener("focus", this.schedule);
    window.removeEventListener("blur", this.cancel);
    this.cancel();
    this.last = "";
    this.bar.replaceChildren();
  }
  private cancel = () => clearTimeout(this.readTimer);
  // A notification, an inactive tab, the hidden iOS log and off-screen history
  // do not qualify. Re-evaluate after the visible conversation has settled.
  schedule = () => {
    this.cancel();
    if (!this.link.shareViews || !this.dialog.open || !document.hasFocus()) return;
    this.readTimer = window.setTimeout(() => {
      const box = this.log.getBoundingClientRect();
      if (!this.dialog.open || box.height < 24) return;
      const ids: string[] = [];
      for (const row of this.log.querySelectorAll<HTMLElement>("[data-received]")) {
        const r = row.querySelector("span")!.getBoundingClientRect();
        const shown = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
        if (shown >= Math.max(24, 0.7 * Math.min(r.height, box.height)))
          ids.push(row.dataset.received!);
      }
      this.link.viewed(ids);
    }, 500);
  };
  refresh(target: Person | undefined, drafts: Iterable<Person>, atBottom: boolean) {
    const { link } = this;
    const current = target?.id ?? "";
    const contacts = new Map<string, Person>();
    for (const p of link.peers) if (link.directPeers.includes(p.id)) contacts.set(p.id, p);
    for (const p of drafts) if (!contacts.has(p.id)) contacts.set(p.id, p);
    for (const line of link.messages)
      if (line.direct && !contacts.has(line.direct.peer.id))
        contacts.set(line.direct.peer.id, line.direct.peer);
    if (target && !contacts.has(current)) contacts.set(current, target);
    for (const p of link.hidden) if (p.id !== current) contacts.delete(p.id);
    const counts = new Map<string, number>();
    for (const line of link.unreadLines) {
      const key = line.direct?.peer.id ?? "";
      if (key === current && atBottom && this.log.clientHeight) link.unreadLines.delete(line);
      else counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    this.nextUnread = counts.has(current) ? undefined : [...link.unreadLines].at(-1);
    this.newer.hidden = !counts.size || !this.log.clientHeight;
    this.newer.textContent = this.nextUnread
      ? (this.nextUnread.direct
          ? "有新私聊"
          : this.nextUnread.world
            ? "世界有新消息"
            : "附近有新消息") + " →"
      : "有新消息 ↓";
    const people = [...contacts.values()];
    const key = JSON.stringify([
      link.world,
      current,
      people.map((p) => [p.id, p.name]),
      [...counts],
    ]);
    if (key === this.last) return;
    this.last = key;
    const left = this.bar.scrollLeft;
    this.bar.replaceChildren();
    const add = (title: string, p?: Person) => {
      const id = p?.id ?? "";
      const button = control(title, () => this.choose(p));
      button.setAttribute("aria-pressed", String(id === current));
      if (p) {
        button.title = "私聊 · " + p.name + " · " + id;
        button.setAttribute("aria-label", "私聊 " + p.name + " " + id.slice(-4));
      }
      const count = counts.get(id);
      if (count) {
        const badge = document.createElement("b");
        badge.textContent = String(count);
        button.append(badge);
      }
      this.bar.append(button);
    };
    add(link.world ? "世界" : "附近");
    for (const p of people) {
      const duplicate = people.some((other) => p.id !== other.id && p.name === other.name);
      add(p.name + (duplicate ? " · " + p.id.slice(-4) : ""), { id: p.id, name: p.name });
    }
    this.bar.scrollLeft = left;
    const button = this.bar.querySelector<HTMLButtonElement>('[aria-pressed="true"]')!;
    if (
      button.offsetLeft < left ||
      button.offsetLeft + button.offsetWidth > left + this.bar.clientWidth
    )
      this.bar.scrollLeft = button.offsetLeft - 12;
    this.options.onChange();
  }
}
