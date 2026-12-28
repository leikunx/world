import {
  chatInterval,
  chatLimit,
  historyLimit,
  waveInterval,
  cleanChat,
  type ChatLine,
  type Down,
  type Person,
} from "./social-protocol";
import { ChatThreads, receiptLabel, type ChatOptions } from "./chat-threads";
import type { CampusLink } from "./campus-link";
import "./campus-chat.css";

export class CampusChat {
  private dialog = document.createElement("dialog");
  private field: HTMLInputElement;
  private send: HTMLButtonElement;
  private mute: HTMLButtonElement;
  private people: HTMLElement;
  private include: HTMLButtonElement;
  private draftReaders?: string[];
  private confirming = false;
  private readers: string[] = [];
  private identity?: string;
  private feedback: HTMLElement;
  private log: HTMLElement;
  private chars: HTMLElement;
  private composing = false;
  private pending = "";
  private deadline?: number;
  private next = 0;
  private nextWave = 0;
  private threads?: ChatThreads;
  private target?: Person;
  private drafts = new Map<
    string,
    { person?: Person; text: string; readers?: string[]; confirming: boolean }
  >();
  private rows = new Map<ChatLine, HTMLElement>();

  constructor(
    private link: CampusLink,
    campusLabel = "XIAMEN · SIMING",
    options?: ChatOptions,
  ) {
    this.identity = link.me?.id;
    const d = this.dialog;
    d.id = "campusChat";
    d.setAttribute("aria-label", "同行聊天");
    // Player text and names are always inserted as plain text below.
    d.innerHTML = `
      <div class="cc-bar"><div><strong>同行聊天</strong><small></small></div>
        <button type="button" class="cc-mute">静音</button>
        <button type="button" class="cc-close" aria-label="关闭聊天">×</button>
      </div>
      <div class="cc-audience"><span class="cc-people"></span>
        <button type="button" class="cc-include" hidden></button>
      </div>
      <div class="cc-log" role="log" aria-label="聊天消息" aria-live="polite"></div>
      <div class="cc-state"><span role="status"></span><small></small></div>
      <div class="cc-compose">
        <input type="text" aria-label="聊天内容" placeholder="和同伴说句话…" autocomplete="off" enterkeyhint="send" spellcheck="false">
        <span class="cc-keyhint"></span>
        <button type="button" class="cc-fold" aria-label="收起键盘">收起</button>
        <button type="button" class="cc-send">发送</button>
      </div>`;
    d.querySelector(".cc-bar small")!.textContent = campusLabel;
    this.field = d.querySelector("input")!;
    this.field.maxLength = chatLimit * 2;
    this.send = d.querySelector(".cc-send")!;
    this.mute = d.querySelector(".cc-mute")!;
    this.people = d.querySelector(".cc-people")!;
    this.include = d.querySelector(".cc-include")!;
    this.feedback = d.querySelector('[role="status"]')!;
    this.chars = d.querySelector(".cc-state small")!;
    this.log = d.querySelector(".cc-log")!;
    if (options) {
      this.threads = new ChatThreads(
        link,
        d,
        this.log,
        options,
        (p) => this.select(p),
        () => this.submit(true),
      );
      this.log.addEventListener("scroll", () => {
        if (d.open && this.nearBottom() && link.unread) this.channels();
      });
    }
    d.querySelector<HTMLButtonElement>(".cc-close")!.onclick = () => d.close();
    d.querySelector<HTMLButtonElement>(".cc-fold")!.onclick = () => this.field.blur();
    d.addEventListener("close", () => {
      if (d.open) return;
      this.link.chatWindow(false);
      this.threads?.close();
      this.clearLog();
      window.visualViewport?.removeEventListener("resize", this.fit);
      window.visualViewport?.removeEventListener("scroll", this.fit);
    });
    this.mute.onclick = () => {
      this.link.mute();
      this.feedback.textContent = "";
      this.sync();
    };
    this.include.onclick = () => {
      this.draftReaders = undefined;
      this.sync();
      this.field.focus({ preventScroll: true });
    };
    this.field.oninput = () => {
      this.feedback.textContent = "";
      if (!this.field.value || !this.draftReaders) this.recipients();
      this.ready();
    };
    this.field.addEventListener("compositionstart", () => (this.composing = true));
    this.field.addEventListener("compositionend", () => {
      this.composing = false;
      this.ready();
    });
    this.field.onkeydown = (e) => {
      if (e.key !== "Enter" || e.isComposing || this.composing || e.keyCode === 229) return;
      e.preventDefault();
      if (!e.repeat) this.submit();
    };
    this.send.onclick = () => this.submit();
    document.body.append(d);
  }
  // Keep the composer above iOS Safari's keyboard, including after rotation.
  private fit = () => {
    const v = window.visualViewport;
    const height = v?.height ?? innerHeight;
    const follow = this.nearBottom();
    this.dialog.classList.toggle("cc-short", height < 260);
    this.dialog.classList.toggle("cc-strip", height < 150);
    this.dialog.classList.toggle("cc-inline", height < 82);
    this.dialog.classList.toggle("cc-keys", height < 36);
    this.dialog.style.setProperty("--cc-height", height + "px");
    this.dialog.style.setProperty("--cc-top", (v?.offsetTop ?? 0) + "px");
    this.dialog.scrollTop = 0;
    if (follow) this.log.scrollTop = this.log.scrollHeight;
    this.threads?.schedule();
    this.channels();
  };
  private nearBottom() {
    return (
      !this.log.clientHeight ||
      this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 50
    );
  }
  private clearLog() {
    this.rows.clear();
    this.log.replaceChildren();
  }
  private channels() {
    if (!this.threads || !this.dialog.open) return;
    const people: Person[] = [];
    for (const draft of this.drafts.values()) if (draft.person) people.push(draft.person);
    this.threads.refresh(this.target, people, this.nearBottom());
  }
  private select(person?: Person) {
    if (this.composing || person?.id === this.target?.id) return;
    if (this.pending) {
      this.feedback.textContent = "请等当前消息发送完成再切换";
      return;
    }
    // A draft stays bound to its original conversation, even if its recipient leaves.
    const key = this.target?.id ?? "";
    if (this.field.value) {
      this.drafts.set(key, {
        person: this.target,
        text: this.field.value,
        readers: this.draftReaders,
        confirming: this.confirming,
      });
    }
    const next = person?.id ?? "";
    const saved = this.drafts.get(next);
    this.drafts.delete(next);
    this.field.value = saved?.text ?? "";
    this.draftReaders = saved?.readers;
    this.confirming = !!saved?.confirming;
    this.target = person && { id: person.id, name: person.name };
    this.feedback.textContent = "";
    this.clearLog();
    if (this.dialog.open) {
      this.sync();
      if (!this.field.disabled) this.field.focus({ preventScroll: true });
    }
  }
  get isOpen() {
    return this.dialog.open;
  }
  show(person?: Person | null) {
    this.composing = false;
    if (this.threads) {
      const latest = [...this.link.unreadLines].at(-1);
      if (person !== undefined) {
        this.select(person ?? undefined);
        // A slow send must never open the wrong conversation for a HUD reply.
        if (person?.id !== this.target?.id) return false;
      } else if (this.target && this.link.hidden.some((p) => p.id === this.target?.id))
        this.select();
      else if (latest && !this.field.value) this.select(latest.direct?.peer);
      this.threads.open();
    }
    this.link.chatWindow(true);
    this.feedback.textContent = "";
    this.dialog.showModal();
    this.fit();
    window.visualViewport?.addEventListener("resize", this.fit);
    window.visualViewport?.addEventListener("scroll", this.fit);
    this.sync();
    if (!this.field.disabled) this.field.focus({ preventScroll: true });
    return true;
  }
  private ready() {
    const n = Array.from(this.field.value).length;
    this.chars.textContent = n + " / " + chatLimit;
    this.chars.classList.toggle("cc-over", n > chatLimit);
    const blocked =
      !!this.pending ||
      this.field.disabled ||
      this.composing ||
      n > chatLimit ||
      !this.readers.length ||
      performance.now() < this.next;
    this.send.disabled = blocked || !cleanChat(this.field.value);
    if (this.threads)
      this.threads.wave.disabled =
        blocked || performance.now() < this.nextWave || (!!n && !cleanChat(this.field.value));
    this.dialog.querySelector(".cc-keyhint")!.textContent =
      this.feedback.textContent ||
      (n > chatLimit
        ? "最多 " + chatLimit + " 字"
        : !this.readers.length
          ? "暂无接收人"
          : "用键盘发送 ↑");
  }
  private recipients() {
    const { connected, muted, status, peers, audience, world } = this.link;
    const target = this.target;
    if (this.threads) this.threads.wave.hidden = !target;
    this.dialog.classList.toggle("cc-private", !!target);
    this.field.placeholder = target
      ? "私聊 " + target.name
      : world
        ? "在思明世界说句话…"
        : "和同伴说句话…";
    if (target) {
      const peer = peers.find((p) => p.id === target.id);
      if (peer) target.name = peer.name;
      this.readers =
        this.link.directPeers.includes(target.id) && audience.includes(target.id)
          ? [target.id]
          : [];
      this.include.hidden = true;
      const name = target.name + " · " + target.id.slice(-4);
      this.people.textContent = this.people.title = !connected
        ? status
        : muted
          ? "已静音，不再收发消息"
          : !this.link.audienceReady
            ? "正在确认接收人…"
            : this.readers.length
              ? "仅私聊 · " + name
              : "暂时无法私聊 · " + name;
      return;
    }
    // Someone walking into view mid-sentence cannot silently join a draft.
    // The server checks the selected IDs again at the instant of forwarding.
    if (!this.field.value) {
      this.draftReaders = undefined;
      this.confirming = false;
    } else if (!this.draftReaders) {
      // A quick reply can start before the first audience comes back. Only
      // consider peers already in view, then narrow to confirmed readers.
      this.confirming = !this.link.audienceReady;
      this.draftReaders = this.confirming ? peers.map((p) => p.id) : audience.slice();
    }
    this.readers = audience.filter((id) => !this.draftReaders || this.draftReaders.includes(id));
    if (this.confirming && this.link.audienceReady) {
      this.draftReaders = this.readers;
      this.confirming = false;
    }
    const added = audience.length - this.readers.length;
    this.include.hidden = !added || !connected || muted;
    this.include.textContent = "加入新同伴 (" + added + ")";
    const names = world
      ? []
      : this.readers.map((id) => peers.find((p) => p.id === id)?.name ?? id.slice(-4));
    this.people.textContent = !connected
      ? status
      : muted
        ? "已静音，不再收发消息"
        : !this.link.audienceReady
          ? "正在确认接收人…"
          : this.readers.length
            ? world
              ? "世界 · 发给 " + this.readers.length + " 人" + (added ? " · 原草稿" : " · 全思明")
              : "发给 " + names.length + " 人 · " + names.join("、")
            : added
              ? this.draftReaders?.length
                ? "原同伴已离开"
                : "请选择接收人"
              : world
                ? "世界 · 暂无可接收消息的玩家"
                : "暂无互相可见的同伴";
    this.people.title = this.people.textContent;
  }
  private sync() {
    const { connected, muted, audience } = this.link;
    const messages = this.link.messages.filter((line) => line.direct?.peer.id === this.target?.id);
    this.mute.textContent = muted ? "恢复聊天" : "静音";
    this.mute.setAttribute("aria-pressed", String(muted));
    this.field.disabled = !connected || muted;
    this.recipients();
    if (!messages.length) {
      this.log.replaceChildren();
      const empty = document.createElement("div");
      empty.className = "cc-empty";
      const title = document.createElement("strong");
      title.textContent = !connected
        ? this.link.paused
          ? "等同步恢复后再聊"
          : "联机后可以聊天"
        : muted
          ? "聊天已静音"
          : !this.link.audienceReady
            ? "正在寻找同伴…"
            : audience.length
              ? "和同行者打个招呼吧"
              : "等同伴来一起聊天";
      const help = document.createElement("span");
      help.textContent = !connected
        ? !this.link.enabled
          ? "关闭聊天，点「单人」再选「加入联机」。"
          : "草稿会保留，恢复后请自己点发送。"
        : this.link.world && !muted
          ? "思明在线少于 100 人时，世界消息会发给全校区开启聊天的玩家。达到 100 人后切换为附近聊天。"
          : !muted && !audience.length
            ? "靠近彼此，或在玩家列表中互相固定。"
            : "只有互相可见的同伴会收到消息。";
      if (this.target && connected && !muted && this.link.audienceReady) {
        title.textContent = this.readers.length
          ? "和" + this.target.name + "打个招呼吧"
          : "对方暂时无法私聊";
        help.textContent = this.readers.length
          ? "点「打招呼」挥手问好，也可以写一句自己的问候。"
          : "双方需要互相可见、开启聊天并使用支持私聊的版本。";
      }
      empty.append(title, help);
      this.log.append(empty);
    } else if (!this.log.querySelector(".cc-line")) {
      this.log.replaceChildren();
      for (const m of messages) this.append(m);
      this.log.scrollTop = this.log.scrollHeight;
      this.threads?.schedule();
    }
    this.channels();
    this.ready();
  }
  private append(m: ChatLine) {
    const line = document.createElement("div");
    line.className = "cc-line" + (m.sent ? " cc-me" : "");
    const author = document.createElement("small"),
      bubble = document.createElement("span");
    const time = new Date(m.at).toTimeString().slice(0, 5);
    author.textContent = m.sent
      ? "我 · 已发给 " + m.sent + " 人　" + time
      : m.from.name + " · " + m.from.id.slice(-4) + "　" + time;
    if (m.world) author.prepend("世界 · ");
    if (m.id) {
      if (m.sent) {
        if (m.direct) author.textContent = "我 · 私聊　" + time;
        const mark = document.createElement("em");
        receiptLabel(mark, m);
        author.append("　", mark);
      } else line.dataset.received = m.id;
    }
    bubble.textContent = (m.direct?.wave ? "👋 " : "") + m.text;
    line.append(author, bubble);
    this.log.querySelector(".cc-empty")?.remove();
    this.log.append(line);
    this.rows.set(m, line);
  }
  private done(error = "") {
    clearTimeout(this.deadline);
    if (!error && this.pending && this.field.value === this.pending) {
      this.field.value = "";
      this.recipients();
      if (this.dialog.classList.contains("cc-strip")) this.field.blur();
    }
    this.pending = "";
    this.feedback.textContent = error;
    this.ready();
  }
  private submit(wave = false) {
    if (this.composing || (wave ? !this.target || this.threads?.wave.disabled : this.send.disabled))
      return;
    if (wave && !this.field.value) this.field.value = "嗨，一起逛逛厦园吗？";
    const text = cleanChat(this.field.value);
    if (!text) return;
    const sent = this.target
      ? this.link.send({ type: "whisper", text, to: this.target.id, wave })
      : this.link.send({
          type: "chat",
          text,
          to: this.readers,
          world: this.link.world || undefined,
        });
    if (!sent) {
      this.feedback.textContent = "暂时无法发送，内容已保留";
      return;
    }
    this.pending = this.field.value;
    this.next = performance.now() + chatInterval;
    this.feedback.textContent = "发送中…";
    this.deadline = window.setTimeout(() => this.done("发送状态未知，请查看消息"), 8000);
    window.setTimeout(() => this.ready(), chatInterval + 30);
    this.ready();
    this.field.focus({ preventScroll: true });
  }
  update(m: Down | { type: "status" }) {
    if ((m.type === "hello" && this.identity && m.me.id !== this.identity) || !this.link.enabled) {
      this.field.value = "";
      this.draftReaders = undefined;
      this.clearLog();
      this.target = undefined;
      this.drafts.clear();
      this.done();
    }
    if (m.type === "hello") this.identity = m.me.id;
    if (m.type === "chat" && m.sent && m.direct?.wave) {
      this.nextWave = performance.now() + waveInterval;
      window.setTimeout(() => this.ready(), waveInterval + 20);
    }
    if (
      m.type === "chat" &&
      m.sent &&
      m.direct?.peer.id === this.target?.id &&
      m.text === cleanChat(this.pending)
    )
      this.done();
    if (m.type === "chatError") this.done(m.text);
    if (m.type === "status" && !this.link.connected && this.pending)
      this.done("联机中断，内容已保留");
    if (!this.dialog.open) return;
    if (m.type === "receipt") {
      for (const [line, node] of this.rows)
        if (line.sent && line.id === m.id) receiptLabel(node.querySelector("em")!, line);
    } else if (m.type === "chat") {
      const bottom = this.nearBottom();
      if (this.link.messages.length === historyLimit)
        for (const [line, node] of this.rows)
          if (!this.link.messages.includes(line)) {
            this.rows.delete(line);
            node.remove();
          }
      if (m.direct?.peer.id === this.target?.id) {
        this.append(m);
        if (m.sent || bottom) this.log.scrollTop = this.log.scrollHeight;
        this.threads?.schedule();
      } else if (!this.rows.size) this.sync();
      this.channels();
    } else if (["hello", "status", "audience", "peers"].includes(m.type)) this.sync();
  }
}
