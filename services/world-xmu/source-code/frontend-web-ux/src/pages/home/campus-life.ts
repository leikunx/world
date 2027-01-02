import { paddleLaunch } from "./training-dock";
import { waterCentre } from "@libraries/xmu-multiplayer/protocol";
import { activeAccount } from "./account-state";
import { haiyunWestArchiveReference } from "./haiyun-west-descriptions";
import { haiyunWestApproach } from "./haiyun-west-visits";
import { haiyunEdgeApproach } from "./haiyun-edge-stops";
import { haiyunEastApproach } from "./haiyun-east-descriptions";
import { haiyunEastStampAt, isHaiyunEastStamp } from "./haiyun-east-stamps";
import { haiyunWestStampAt, isHaiyunWestStamp } from "./haiyun-west-stamps";
import { haiyunWingForKey } from "./haiyun-wings";
import { chemistryBuildingOrder } from "./chemistry-directory";
import { isUnverifiedBuildingName } from "./numbered-building-name";
import {
  isLocationOnlyNumberedBuilding,
  numberedBuildingLocation,
  numberedBuildingReference,
  passportSiteName,
} from "./numbered-building-presentation";
import { onlineControls } from "@libraries/xmu-multiplayer/controls";
import type * as T from "three";
import type { Input } from "./hud";
import type { GameAudio } from "./sound";
import type { ChatFeed } from "./chat-feed";
import type {
  ChatLine,
  Person,
  Down,
  Invitation,
  Peer,
  SceneShot,
} from "@libraries/xmu-multiplayer/protocol";
import {
  around,
  byKey,
  legacySites,
  siteById,
  type Site,
} from "../../../../backend-service/social-sites";
import { nanputuoApproach, nanputuoKey } from "../../../../backend-service/landmarks";
import { exteriorAt, exteriorStart, isCourtyardGate } from "./outdoor-visit";
import { nanputuoWalk } from "./nanputuo-stop";
import { CampusLink, locationOf } from "./campus-link";
import type { SaveAccess } from "./persistence";
import { syncedNickname } from "../../startup/nickname";
import { StampBook, type Stamp } from "./stamp-book";
import {
  furongTunnelPassportKey,
  isPassportReference,
  passportArrivalSite,
  passportCandidates,
} from "./passport-approach";
import { tunnelFacilityCard } from "./tunnel-facilities";
import { museumApproach, museumWalk } from "./museum-approach";
import type { Visitors } from "./live-actors";
import type { CampusPanel, Page } from "./campus-panel";
import type { CampusChat } from "@libraries/xmu-multiplayer/chat";
import type { Portrait } from "./postcards";
import "./campus-life.css";

const el = (id: string) => document.getElementById(id)!;
const unlock = (name: string) => "你已成功打卡" + name;
const visits = new Map<string, number>();
export class CampusLife {
  readonly book = new StampBook();
  readonly link = new CampusLink((msg) => this.receive(msg));
  readonly hud = document.createElement("div");
  readonly offer = document.createElement("div");
  private panel?: CampusPanel;
  private chat?: CampusChat;
  private feed?: ChatFeed;
  private openingChat = false;
  private visitors?: Visitors;
  private loading = false;
  private checkAt = 0;
  private lastLocation = "";
  private lastPrompt = "";
  private nearby: Site[] = [];
  private primary?: Site;
  private holdUntil = 0;
  private invitation?: Invitation;
  private timer?: number;
  private countdown?: SceneShot;
  private portrait?: Portrait;
  private groupPhoto = false;
  private lens?: Site;
  private toast?: number;
  private waiting = new Map<string, number>();
  private blocked = false;
  constructor(
    readonly input: Input,
    private scene: T.Scene,
    private camera: T.PerspectiveCamera,
    private sound: GameAudio,
    private nickname: string,
    private saves: SaveAccess,
  ) {
    this.hud.id = "campusLife";
    this.hud.innerHTML = `
   ${onlineControls}
   <div id="stampDock">
   <button id="passportOpen" title="打卡护照" aria-label="打卡护照" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="10" r="4"/><path d="M8 10h8M9 17h6"/></svg><span>护照</span></button>
   <button id="waterGear" aria-label="水上载具" title="水上载具" aria-haspopup="dialog" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h20l-4 5H6zm6 0 6-7 3 2-6 5M2 20q2-2 5 0t5 0 5 0 5 0"/></svg><span>水上载具</span></button>
   <button id="stampNow" hidden><span aria-hidden="true">✦</span><b></b></button>
   <div id="stampSuccess" role="status" hidden></div>
   </div>
   <div id="stampLens" hidden><button id="exitLens">退出</button><span>拖动画面取景</span><button id="snapCard">拍明信片</button></div>`;
    this.offer.id = "stampParty";
    this.offer.hidden = true;
    this.hud.append(this.offer);
    el("hud").append(this.hud);
    el("onlineOpen").onclick = () => this.open("friends");
    el("chatOpen").onclick = () => this.openChat();
    window.addEventListener("keydown", (event) => {
      if (
        event.key !== "Enter" ||
        event.isComposing ||
        event.repeat ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        this.hud.hidden ||
        this.lens ||
        document.querySelector("dialog[open]") ||
        (event.target instanceof HTMLElement &&
          event.target.closest("input, textarea, select, button, a, [contenteditable]"))
      )
        return;
      event.preventDefault();
      this.openChat();
    });
    el("passportOpen").onclick = () => this.open("book");
    input.g.waterPass = this.book;
    el("waterGear").onclick = () => this.open("site", byKey.get(waterCentre)!);
    el("stampNow").onclick = () => {
      if (!this.primary) return;
      if (this.stamped(this.primary)) this.open("site", this.primary);
      else this.stamp(this.primary);
    };
    el("exitLens").onclick = () => this.framePhoto();
    el("snapCard").onclick = () => {
      if (!this.lens) return;
      const place = this.lens;
      const me = { id: this.link.me?.id ?? "", name: this.nickname };
      const peer = { ...me, ...locationOf(this.input.g) };
      this.framePhoto();
      void this.picture({ site: place.key, token: "", people: [peer], at: Date.now() });
    };
    input.g.rewardFinish = this.book.color === 3 && this.book.marks.size >= 3 ? 3 : 0;
    if (activeAccount())
      window.addEventListener("siming-restored", () => {
        this.book.load();
        this.nickname = activeAccount()!.nickname;
        input.g.rewardFinish = this.book.color === 3 && this.book.marks.size >= 3 ? 3 : 0;
        this.lastLocation = "";
      });
    this.startPlay();
  }
  private startPlay() {
    // A standalone photo, tour or feedback form need not join the game.
    const view = el("viewfinder");
    if (!view.hidden) {
      const observer = new MutationObserver(() => {
        if (!view.hidden) return;
        observer.disconnect();
        this.startPlay();
      });
      observer.observe(view, { attributes: true, attributeFilter: ["hidden"] });
      return;
    }
    const preview = document.querySelector("#album[open], #feedback[open]");
    if (preview) {
      preview.addEventListener("close", () => this.startPlay(), { once: true });
      return;
    }
    // Only an existing solo preference or the server's hello admits
    // this page. Switching to solo after a failed join is a temporary visit.
    if (!this.link.enabled) void this.saves.resume?.(() => !this.link.enabled);
    this.link.start(this.nickname, {
      resume: async (current) => {
        await this.saves.resume?.(current);
        if (!current()) return;
        const paused = document.querySelector<HTMLDialogElement>("#playElsewhere");
        paused?.close();
        paused?.remove();
      },
      pause: () => {
        this.saves.pause?.(true);
        this.input.pauseVisit();
        if (document.getElementById("playElsewhere")) return;
        const dialog = document.createElement("dialog");
        dialog.id = "playElsewhere";
        dialog.setAttribute("aria-labelledby", "playElsewhereTitle");
        dialog.innerHTML = `
          <h2 id="playElsewhereTitle">本页已暂停</h2>
          <p>切回本页时，游戏会从上次存档继续。</p>`;
        dialog.oncancel = (event) => event.preventDefault();
        document.body.append(dialog);
        dialog.showModal();
      },
    });
  }
  private stampPlaces(sites = this.nearby) {
    return passportCandidates(
      this.input.g,
      sites,
      this.input.stampFocus,
      this.input.atExteriorReference,
    );
  }
  get closeBy() {
    return this.stampPlaces().sites;
  }
  openChat(peer?: Person | null) {
    if (this.openingChat || this.chat?.isOpen || this.hud.hidden || this.lens) return;
    this.openingChat = true;
    this.input.releaseMouse();
    this.input.clearInput();
    void import("@libraries/xmu-multiplayer/chat")
      .then(({ CampusChat }) => {
        if (document.querySelector("dialog[open]") || this.hud.hidden || this.lens) return;
        this.chat ??= new CampusChat(this.link, undefined, {
          onChange: () => this.unread(),
          audioEnabled: () => el("audio").getAttribute("aria-pressed") === "true",
          enableAudio: async () => {
            const ctx = await this.sound.enable();
            if (ctx?.state !== "running") return false;
            this.sound.cue([659, 880]);
            return true;
          },
        });
        if (!this.chat.show(peer)) return this.say("上一条消息还在发送，请稍后再试");
        this.feed?.clear();
        this.unread();
      })
      .catch(() => this.say("聊天暂时无法打开，请稍后重试"))
      .finally(() => (this.openingChat = false));
  }
  private unread() {
    const count = this.link.unread;
    const button = el("chatOpen");
    const badge = button.querySelector("b")!;
    badge.hidden = !count;
    badge.textContent = count > 9 ? "9+" : String(count);
    button.setAttribute("aria-label", count ? "同行聊天，" + count + " 条未读" : "同行聊天");
  }
  get taking() {
    return !!this.portrait;
  }
  get posingTogether() {
    return this.taking && this.groupPhoto;
  }
  private stamped(site: Site) {
    const mark = this.book.marks.get(site.key);
    // An imported personal stamp belongs in the account's passport even
    // before this identity earns its first public leaderboard entry here.
    return !!mark && (!!activeAccount() || !this.link.connected || mark.online);
  }
  framePhoto(site?: Site) {
    this.lens = site;
    el("stampLens").hidden = !site;
    this.hud.classList.toggle("framing", !!site);
    if (site) this.panel?.close();
  }
  open(page: Page, site?: Site) {
    this.input.releaseMouse();
    this.input.clearInput();
    void import("./campus-panel")
      .then(({ CampusPanel }) => {
        this.panel ??= new CampusPanel(this);
        this.panel.show(page, site);
      })
      .catch(() => this.say("护照暂时打不开，请稍后重试"));
  }
  travel(p: Site | Peer) {
    const spot = "walkX" in p;
    if (spot && p.key === haiyunWestArchiveReference.legacyKey)
      return this.say(haiyunWestArchiveReference.hint);
    const facility = spot ? tunnelFacilityCard(p.key) : undefined;
    if (facility) return this.say(facility.access.hint);
    const reference = spot ? numberedBuildingReference(p) : undefined;
    const archive = reference?.archiveOnly === true;
    const tunnel = spot && p.key === furongTunnelPassportKey;
    const exterior = archive
      ? reference?.approach
      : spot
        ? (haiyunEdgeApproach(p.key) ?? haiyunEastApproach(p.key) ?? haiyunWestApproach(p.key))
        : undefined;
    const x = exterior?.walk[0] ?? (spot ? p.walkX : p.x);
    const z = exterior?.walk[1] ?? (spot ? p.walkZ : p.z);
    const yaw = spot
      ? Math.atan2((exterior?.look[0] ?? p.x) - x, z - (exterior?.look[1] ?? p.z))
      : p.yaw;
    const front = spot && !exterior ? exteriorStart(p.key) : undefined;
    const launch = spot && p.key === waterCentre ? paddleLaunch : undefined;
    const target = launch ??
      front ??
      (spot ? (nanputuoWalk(p.key) ?? museumWalk(p.key)) : undefined) ?? { x, z, yaw };
    const request = this.panel?.pageId;
    this.input.prepareArrival(target, () => {
      if (!this.panel?.isOpen || this.panel.pageId !== request) return;
      if (
        !this.input.g.walkTo(
          target,
          target.yaw,
          exterior?.pitch ?? front?.pitch ?? (launch ? 0.14 : -0.1),
        )
      )
        return this.say("附近没有安全落点");
      this.input.g.stampArrival = spot
        ? tunnel ||
          chemistryBuildingOrder.has(p.key) ||
          isLocationOnlyNumberedBuilding(p) ||
          isPassportReference(p.key) ||
          isHaiyunEastStamp(p.key) ||
          isHaiyunWestStamp(p.key) ||
          haiyunWingForKey(p.key)
          ? undefined
          : p.key
        : -1;
      this.panel.close();
      if (tunnel) {
        this.input.finishTravel("已到芙蓉隧道西口外 · 向里步行", -1, "芙蓉隧道西口外");
        return;
      }
      const name = spot ? passportSiteName(p) : p.name;
      this.input.finishTravel(
        (archive ? "楼外参考 · " : "已抵达 · ") + name,
        -1,
        name,
        archive && spot ? p.key : undefined,
      );
    });
  }
  say(message: string, duration = 3200) {
    if (this.panel?.isOpen) return this.panel.notice(message);
    const toast = el("stampSuccess");
    toast.textContent = message;
    toast.hidden = false;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      toast.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    clearTimeout(this.toast);
    this.toast = window.setTimeout(() => (toast.hidden = true), duration);
  }
  private players(actors: Peer[]) {
    if (this.visitors) return this.visitors.update(actors);
    if (!actors.length || this.loading) return;
    this.loading = true;
    void import("./live-actors")
      .then(({ Visitors }) => {
        this.visitors = new Visitors(
          this.scene,
          this.camera,
          (peer) => this.openChat(peer),
          this.input.g,
        );
        this.visitors.update(this.link.peers);
      })
      .catch(() => this.say("伙伴模型暂时无法载入"))
      .finally(() => (this.loading = false));
  }
  private async notifyChat(line: ChatLine) {
    if (line.direct?.wave) {
      if (line.sent) this.input.g.waveAt = performance.now();
      else this.visitors?.wave(line.from.id);
    }
    if (!line.sent && !line.direct) this.visitors?.speak(line.from.id, line.text);
    if (line.sent) {
      this.feed?.receive(line);
      return;
    }
    if (this.chat?.isOpen || this.hud.hidden || this.lens || document.hidden) return;
    if (!this.feed) {
      const { ChatFeed } = await import("./chat-feed");
      this.feed ??= new ChatFeed(this.hud, this.link, (p) => this.openChat(p), this.sound.cue);
    }
    if (
      this.link.unreadLines.has(line) &&
      this.link.connected &&
      !this.link.muted &&
      !this.chat?.isOpen &&
      !document.hidden &&
      !this.link.hidden.some((p) => p.id === line.from.id)
    )
      this.feed.receive(line);
  }
  private receive(msg: Down | { type: "status" }) {
    if (msg.type === "hello" || msg.type === "name") {
      this.nickname = msg.me.name;
      syncedNickname(this.nickname);
    }
    this.chat?.update(msg);
    // An open conversation can consume the new line without changing its tabs.
    if (msg.type === "chat" || msg.type === "hello" || msg.type === "status") this.unread();
    switch (msg.type) {
      case "chat":
        void this.notifyChat(msg).catch(() => {}); // Badge and history still work offline.
        break;
      case "chatError":
        if (!this.chat?.isOpen && !this.feed?.finish(msg.text)) this.say(msg.text);
        break;
      case "status":
      case "hello":
      case "total": {
        if (msg.type === "status") this.feed?.prune();
        if (!this.link.enabled)
          this.saves.unavailable?.("临时单人漫游，未确认角色。加入联机后才会保存。");
        const button = el("onlineOpen");
        const count = this.link.connected ? this.link.count : undefined;
        const label = button.querySelector("span")!;
        if (count !== undefined) {
          const suffix = document.createElement("span");
          suffix.textContent = " 在线";
          label.replaceChildren(String(count), suffix);
        } else {
          label.textContent = this.link.paused ? "联机暂缓" : this.link.enabled ? "联机" : "单人";
        }
        const description = count === undefined ? this.link.status : count + " 在线";
        button.title = description + " · 玩家与好友";
        button.setAttribute("aria-label", button.title);
        button.classList.toggle("has-count", count !== undefined);
        button.classList.toggle("connected", this.link.connected);
        el("hud").classList.toggle("sync-paused", this.link.paused);
        if (msg.type === "hello") {
          this.book.merge(msg.marks);
          this.lastLocation = "";
          visits.clear();
          this.link.move(this.input.g, performance.now(), true);
          if (this.link.inviter) {
            this.say(
              this.link.hidden.some((p) => p.id === this.link.inviter)
                ? "邀请人已被你隐藏，可在玩家列表中恢复"
                : "已优先显示邀请人，点击在线人数可找 TA",
            );
          }
        } else if (msg.type === "status" && !this.link.connected) {
          this.feed?.clear();
          this.players(this.link.peers);
          this.endParty();
          for (const site of this.waiting.keys()) this.local(site);
        }
        break;
      }
      case "peers":
        this.feed?.prune();
        this.players(this.link.peers);
        break;
      case "steps":
        this.players(this.link.peers);
        break;
      case "name":
        this.say("昵称已更新，旧印章保留原名");
        break;
      case "note":
        this.say(msg.text);
        break;
      case "mark":
        this.record(msg.mark, true);
        break;
      case "offer":
        this.offerGroup(msg.invite);
        break;
      case "end":
        if (msg.token === this.invitation?.token) {
          this.endParty();
          if (msg.text) this.say(msg.text);
        }
        break;
      case "timer":
        this.countdown = msg.shot;
        this.panel?.close();
        this.presentParty();
        void import("./postcards").then((m) => m.prepare(msg.shot)).catch(() => {});
        break;
      case "picture":
        this.record(msg.mark, true);
        void this.picture(msg.shot);
        break;
    }
    this.panel?.update(msg);
  }
  private async picture(shot: SceneShot) {
    try {
      const { compose } = await import("./postcards");
      const portrait = await compose(
        shot,
        (_card, saved) => {
          this.say(saved ? "明信片已存入本机相册" : "本机空间不足，请直接下载照片");
          this.open("album");
        },
        () => this.say("照片未保存，打卡进度已保留"),
      );
      // Keep the solo shot faithful to the viewfinder. A group uses the
      // separate lineup in place of the regular player and parked car.
      this.groupPhoto = shot.people.length > 1;
      this.portrait = portrait;
    } catch {
      this.say("照片未保存，可在这里重新拍摄");
    }
  }
  capture(renderer: T.WebGLRenderer) {
    const current = this.portrait;
    if (!current) return;
    this.portrait = undefined;
    current(renderer);
    // Restore the regular view after the one-frame group composition.
    renderer.domElement.dispatchEvent(new Event("textureloaded"));
  }
  private endParty() {
    this.invitation = undefined;
    this.countdown = undefined;
    clearInterval(this.timer);
    this.offer.hidden = true;
    this.offer.replaceChildren();
  }
  invite(s: Site) {
    if (isLocationOnlyNumberedBuilding(s)) return;
    this.link.move(this.input.g, performance.now(), true);
    this.link.send({ type: "invite", site: s.key });
  }
  private offerGroup(e: Invitation) {
    const site = byKey.get(e.site);
    if (
      (site && isLocationOnlyNumberedBuilding(site)) ||
      this.blocked ||
      document.hidden ||
      this.lens ||
      document.querySelector("dialog[open]:not(#campusPanel)")
    ) {
      this.link.send({ type: "decline", token: e.token });
      return;
    }
    if (!this.invitation) {
      this.panel?.close();
      this.timer = window.setInterval(() => this.partyClock(), 250);
    }
    this.invitation = e;
    this.presentParty();
  }
  private partyClock() {
    const s = this.countdown ?? this.invitation;
    if (!s) return;
    const secs = Math.ceil((("at" in s ? s.at : s.by) - this.link.time) / 1000);
    const text = secs > 0 ? secs + "" : this.countdown ? "留影中" : "结束";
    const value = this.offer.querySelector("strong");
    if (value && value.textContent !== text) value.textContent = text;
  }
  private presentParty() {
    const e = this.invitation;
    if (!e) return;
    this.offer.hidden = false;
    this.offer.replaceChildren();
    const host = e.host.id === this.link.me?.id,
      joined = e.people.some((p) => p.id === this.link.me?.id);
    const title = document.createElement("b");
    title.textContent =
      (this.countdown ? "准备合影" : host ? "邀请同行者" : e.host.name + " 邀你合影") +
      " · " +
      passportSiteName(byKey.get(e.site)!);
    const note = document.createElement("small");
    note.textContent = joined
      ? e.people.map((p) => p.name).join("、")
      : "同意后将一起打卡，照片与昵称保存在参与者本机";
    this.offer.append(title, note, document.createElement("strong"));
    const action = (text: string, type: "cancel" | "join" | "decline" | "shoot") => {
      const b = document.createElement("button");
      b.textContent = text;
      b.onclick = () => this.link.send({ type, token: e.token });
      this.offer.append(b);
      return b;
    };
    action(host ? "取消合影" : joined ? "退出" : "婉拒", host ? "cancel" : "decline");
    if (!this.countdown) {
      if (host)
        action(e.people.length < 2 ? "等待加入" : "开始合影", "shoot").disabled =
          e.people.length < 2;
      else if (!joined) action("加入合影", "join");
    }
    this.partyClock();
  }
  stamp(site: Site) {
    if (isLocationOnlyNumberedBuilding(site) || this.waiting.has(site.key)) return;
    const g = this.input.g;
    const matches = around({ x: g.subject.x, z: g.subject.z, y: g.height });
    if (!this.stampPlaces(matches.map(({ site }) => site)).sites.includes(site)) {
      this.say("离得有点远，靠近后再打卡");
      return;
    }
    this.primary = site;
    this.holdUntil = performance.now() + 4500;
    this.link.move(g, performance.now(), true);
    if (this.link.send({ type: "stamp", site: site.key })) {
      this.waiting.set(
        site.key,
        window.setTimeout(() => this.local(site.key), 5500),
      );
    } else this.local(site.key);
  }
  private local(site: string) {
    this.record({ site, at: Date.now(), together: false }, false);
  }
  private record(mark: Stamp, online: boolean) {
    clearTimeout(this.waiting.get(mark.site));
    this.waiting.delete(mark.site);
    const first = this.book.marks.size === 0;
    const awarded = mark.site === waterCentre && !this.book.marks.has(waterCentre);
    this.book.add({ ...mark, name: this.nickname }, online);
    this.book.save();
    if (!online) this.panel?.update({ type: "mark", mark, first });
    const site = byKey.get(mark.site)!;
    // Keep received records from older clients without promoting a reference into a reward.
    if (isLocationOnlyNumberedBuilding(site) || site.key === haiyunWestArchiveReference.legacyKey)
      return;
    this.sound.cue([523, 659, 784, 1047]);
    const visited = this.input.g.visited;
    let hint = "";
    if (first) {
      if (mark.site === legacySites[0] && !visited.has(0)) hint = " · 走进门洞可点亮探索地标";
      else if (visited.size === 0) hint = " · 靠近探索地标可自动点亮";
    }
    const { main, references, mainCollected, referenceCollected } = this.book.collection;
    const progress = isUnverifiedBuildingName(site)
      ? `楼外记录 ${referenceCollected}/${references.length}`
      : `护照收集 ${mainCollected}/${main.length}`;
    this.say(
      unlock(passportSiteName(site)) +
        (awarded ? " · 已解锁皮划艇和桨板" : "") +
        (this.book.stored
          ? online
            ? ""
            : activeAccount()
              ? " · 个人护照"
              : " · 仅本机"
          : " · 仅本次") +
        " · " +
        progress +
        hint,
      hint ? 4800 : 3200,
    );
    this.lastLocation = "";
  }
  private check(now: number) {
    const g = this.input.g;
    const arrival = g.stampArrival;
    // A stamp prompt at this crossing must clear as soon as we leave
    // the shelter or gate, even during a sprint between regular checks.
    const active = this.primary?.key;
    const crossing = active === "p389913" || active === "b392913";
    const onSteps = active && (isHaiyunEastStamp(active) || isHaiyunWestStamp(active));
    if (now < this.checkAt && arrival === undefined && !crossing && !onSteps) return;
    this.checkAt = now + 200;
    const { x, z } = g.subject,
      y = g.height;
    const approach = nanputuoApproach(x, z);
    const location = [
      Math.round(x * 4),
      Math.round(y * 4),
      Math.round(z * 4),
      approach?.label,
      // A porch edge can cross a single 25 cm proximity cache cell.
      haiyunEastStampAt(g),
      haiyunWestStampAt(g),
    ].join(",");
    if (location !== this.lastLocation || arrival !== undefined) {
      const matches = around({ x, y, z });
      this.nearby = matches.map((m) => m.site);
      // A foreground doorway is a better walking label than a distant
      // landmark. Use the closest footprint regardless of stamps collected.
      const front = g.underground ? undefined : matches[0];
      const numbered = front && numberedBuildingLocation(front.site);
      if (front && numbered && (front.d <= 5 || matches.length === 1)) {
        // On the wooded hill the visible wall and passport outline differ.
        // Give the direction to the footprint without claiming an entrance.
        const { site } = front;
        const turn = Math.round(Math.atan2(site.x - x, z - site.z) / (Math.PI / 4));
        const side = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"][(turn + 8) % 8];
        this.input.nearbyFront = {
          x,
          z,
          key: site.key,
          name: site.key === "osm-1593601206" ? "五老峰山道东侧楼外" : numbered,
          hint: "楼名待核" + (front.d > 5 ? " · 楼体在" + side + "侧" : "") + " · 仅外观",
        };
      } else
        this.input.nearbyFront =
          front && front.d <= 5 && front.site.key === "p389932"
            ? { x, z, name: front.site.name }
            : undefined;
      this.lastLocation = location;
    }
    const { sites: nearby, preferred: local } = this.stampPlaces();
    const museumKey = g.walkingOnGround ? museumApproach(x, z) : undefined;
    const museum = museumKey ? nearby.find((site) => site.key === museumKey) : undefined;
    const temple =
      approach && g.walkingOnGround ? nearby.find((site) => site.key === nanputuoKey) : undefined;
    // An identified door can have several eligible neighbours. Keep them
    // available in the passport, including after the closest one is stamped.
    const exterior =
      g.walkingOnGround && !g.underground && !g.footSupport?.floor ? exteriorAt(x, z) : undefined;
    const door = exterior ? nearby.find((site) => site.key === exterior) : undefined;
    const preferred = local ?? temple ?? museum ?? door;
    if (arrival !== undefined) {
      g.stampArrival = undefined;
      const found = passportArrivalSite(arrival, nearby, preferred);
      if (found) this.stamp(found);
    }
    // An indoor POI can share its parent building’s stamp. Prefer that
    // building only within its actual range, even if already stamped.
    const key = this.input.stampFocus;
    const selected = key ? siteById(key) : undefined;
    if (
      isCourtyardGate(exterior) ||
      this.input.atExteriorReference ||
      (selected && isLocationOnlyNumberedBuilding(selected))
    ) {
      // Reaching an unmodeled service or a closed gate must not promote
      // the host building or a nearby entrance as the requested stamp.
      this.primary = undefined;
      this.holdUntil = 0;
    } else if (preferred) {
      this.primary = preferred;
      // The local preference ends as soon as the player leaves the approach.
      this.holdUntil = 0;
    } else if (selected && !isLocationOnlyNumberedBuilding(selected) && nearby.includes(selected))
      this.primary = selected;
    else if (!this.primary || !nearby.includes(this.primary) || now >= this.holdUntil) {
      // Anonymous outlines keep their numbers in the passport, where the
      // player can compare them. Don't suggest a bare number while walking.
      const named = nearby.filter((s) => !isUnverifiedBuildingName(s));
      this.primary =
        named.find((s) => s.key === this.input.nearbyFront?.key) ??
        named.find((s) => !this.stamped(s)) ??
        named[0];
    }
    const site = this.primary;
    const showGear = g.boating || this.nearby.some((s) => s.key === waterCentre);
    const gear = el("waterGear");
    if (gear.hidden === showGear) gear.hidden = !showGear;
    const prompt =
      site && !isLocationOnlyNumberedBuilding(site)
        ? (this.stamped(site) ? "已打卡 · " : "打卡 · ") +
          ((temple === site && approach?.label) || passportSiteName(site))
        : "";
    if (prompt !== this.lastPrompt) {
      const tap = el("stampNow");
      tap.hidden = !prompt;
      tap.querySelector("b")!.textContent = prompt;
      tap.classList.toggle("done", !!site && this.stamped(site));
      this.lastPrompt = prompt;
    }
    // Count a visit once on the device, independent of the stamp button.
    const nearest = this.nearby[0];
    if (nearest && this.link.connected && now - (visits.get(nearest.key) ?? -Infinity) > 60000) {
      this.link.move(g, now, true);
      if (this.link.send({ type: "visit", site: nearest.key })) visits.set(nearest.key, now);
    }
  }
  frame(now: number, hide: boolean) {
    const g = this.input.g;
    if (this.book.color && !g.rewardFinish) {
      this.book.color = 0;
      this.book.save();
    }
    this.blocked = hide;
    const invisible = hide || !el("compact").hidden;
    if (this.hud.hidden !== invisible) this.hud.hidden = invisible;
    if (!hide) {
      this.link.move(g, now);
      this.check(now);
    }
    const changed = this.visitors?.frame(now, hide || this.taking || !!this.lens, g.subject);
    if (now - g.waveAt >= 2200 && Number.isFinite(g.waveAt)) g.waveAt = -Infinity;
    return !!changed || this.taking || Number.isFinite(g.waveAt);
  }
}
