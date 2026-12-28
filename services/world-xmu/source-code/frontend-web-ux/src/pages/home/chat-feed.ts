import { chatInterval, type ChatLine, type Person } from "@libraries/xmu-multiplayer/protocol";
import type { CampusLink } from "./campus-link";
import "./chat-feed.css";

type Card = {
  id: string;
  direct: boolean;
  count: number;
  at: number;
  node: HTMLElement;
  timer?: number;
};

/** A passive overlay. Only the explicit actions take touches away from the scene. */
export class ChatFeed {
  private list = document.createElement("div");
  private cards: Card[] = [];
  private nextChime = 0;
  private nextReply = 0;
  private reply?: { card: Card; text: string; timer: number };
  constructor(
    host: HTMLElement,
    private link: CampusLink,
    private open: (peer: Person | null) => void,
    private cue: (notes: number[]) => void,
  ) {
    this.list.id = "chatFeed";
    this.list.setAttribute("role", "log");
    this.list.setAttribute("aria-label", "新消息");
    this.list.setAttribute("aria-live", "polite");
    host.append(this.list);
  }
  private remove(card: Card) {
    clearTimeout(card.timer);
    card.node.remove();
    this.cards = this.cards.filter((other) => other !== card);
  }
  clear() {
    for (const card of this.cards) this.remove(card);
    clearTimeout(this.reply?.timer);
    this.reply = undefined;
  }
  prune() {
    for (const card of this.cards)
      if (this.link.hidden.some((person) => person.id === card.id)) this.remove(card);
  }
  private action(title: string, fn: () => void) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = title;
    button.onclick = fn;
    return button;
  }
  private quick(card: Card, text: string) {
    if (this.reply || this.link.muted || performance.now() < this.nextReply) return;
    if (!this.link.send({ type: "whisper", to: card.id, text })) {
      this.status(card, "连接暂不可用，未发送");
      return;
    }
    this.nextReply = performance.now() + chatInterval;
    this.status(card, "正在回复…");
    this.reply = {
      card,
      text,
      timer: window.setTimeout(() => this.finish("发送状态未知，请查看聊天"), 8000),
    };
  }
  private status(card: Card, text: string) {
    const actions = card.node.querySelector(".cf-actions");
    if (actions) actions.textContent = text;
  }
  finish(error: string) {
    if (!this.reply) return false;
    const { card, timer, text } = this.reply;
    clearTimeout(timer);
    this.reply = undefined;
    this.status(card, error || "已回复 · " + text);
    return true;
  }
  receive(line: ChatLine) {
    const now = performance.now();
    if (line.sent) {
      if (
        this.reply &&
        line.direct?.peer.id === this.reply.card.id &&
        line.text === this.reply.text
      )
        this.finish("");
      return;
    }
    const { from, direct } = line;
    const previous = this.cards.find(
      (card) => card.id === from.id && card.direct === !!direct && now - card.at < 3000,
    );
    if (previous) this.remove(previous);
    if (this.cards.length >= 3) this.remove(this.cards[0]!);
    const card: Card = {
      id: from.id,
      direct: !!direct,
      count: (previous?.count ?? 0) + 1,
      at: now,
      node: document.createElement("section"),
    };
    const { node } = card;
    node.className = direct ? "cf-direct" : "cf-nearby";
    const name = document.createElement("strong");
    name.textContent = from.name;
    const caption = document.createElement("small");
    caption.textContent = direct?.wave
      ? "向你挥手"
      : direct
        ? "私聊"
        : line.world
          ? "世界"
          : "附近";
    if (card.count > 1) caption.textContent += " · " + card.count + " 条";
    const text = document.createElement("span");
    text.textContent = line.text;
    if (direct) {
      const heading = document.createElement("div");
      heading.className = "cf-title";
      const sign = document.createElement("i");
      sign.textContent = direct.wave ? "👋" : (Array.from(from.name)[0] ?? "");
      heading.append(sign, name, caption);
      const actions = document.createElement("div");
      actions.className = "cf-actions";
      for (const copy of ["好呀！", "等我一下"])
        actions.append(this.action(copy, () => this.quick(card, copy)));
      actions.append(this.action("回复", () => this.open(from)));
      node.append(heading, text, actions);
    } else {
      const read = this.action("", () => this.open(null));
      read.append(caption, name, text);
      node.append(read);
    }
    this.list.append(node);
    this.cards.push(card);
    card.timer = window.setTimeout(() => this.remove(card), direct ? 10000 : 8000);
    if (!previous && this.link.chime && now >= this.nextChime) {
      this.nextChime = now + 2800;
      this.cue(direct ? [659, 880] : [659]);
    }
  }
}
