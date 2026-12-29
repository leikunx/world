import { preparePaddle } from "./watercraft";
import { activeAccount } from "./account-state";
import { haiyunWestArchiveReference, haiyunWestDescription } from "./haiyun-west-descriptions";
import { haiyunWestTarget } from "./haiyun-west-visits";
import { haiyunEastDescription, haiyunEastTarget } from "./haiyun-east-descriptions";
import {
  PlayerDirectory,
  button,
  el,
  group,
  head,
  hint,
  info,
  input,
  label,
  pager,
} from "@libraries/xmu-multiplayer/directory";
import type { CampusLife } from "./campus-life";
import { byKey, type Site } from "../../../../backend-service/social-sites";
import {
  boardNames,
  waterCentre,
  type Paddle,
  type BoardKey,
  type Down,
  type SiteReport,
  type Score,
} from "@libraries/xmu-multiplayer/protocol";
import { routes, formatDay, region, regions, stampDate } from "./stamp-book";
import { isUnverifiedBuildingName } from "./numbered-building-name";
import { numberedBuildingReference, passportSiteName } from "./numbered-building-presentation";
import { cachedMap } from "./atlas";
import "./campus-panel.css";

const headings = { friends: "玩家", book: "护照", trails: "路线", boards: "排行", album: "相册" };
export type Page = keyof typeof headings | "site";
type TrailStop = { route: (typeof routes)[number]; index: number; loading?: boolean };
const empty = (msg: string) => el("p", msg, "cp-empty");

export class CampusPanel {
  private dialog = el("dialog");
  private directory: PlayerDirectory;
  private body = el("section");
  private alert = el("output");
  private tabs = el("nav");
  private timer?: number;
  private page: Page = "book";
  private place?: Site;
  private trail?: TrailStop;
  private board: BoardKey = "all";
  private siteQuery = "";
  private district = "";
  private filter = "全部";
  private exteriorRecords = false;
  private start = 0;
  private photos: string[] = [];
  private from: Page = "book";
  pageId = 0;
  get isOpen() {
    return this.dialog.open;
  }
  private get book() {
    return this.campus.book;
  }
  private get link() {
    return this.campus.link;
  }
  private get g() {
    return this.campus.input.g;
  }
  constructor(private campus: CampusLife) {
    this.directory = new PlayerDirectory(this.body, this.link, {
      position: () => this.g.subject,
      travel: (p) => this.campus.travel(p),
      chat: (p) => {
        this.close();
        this.campus.openChat(p);
      },
      notice: (text) => this.notice(text),
      help: "思明少于 100 人时可在世界聊天，达到 100 人后切换为附近聊天。点画面中伙伴的昵称可私聊。在线时公开昵称、ID 和游戏位置，打卡会署名。",
    });
    const dialog = this.dialog;
    dialog.id = "campusPanel";
    dialog.setAttribute("aria-label", "厦园同行");
    const close = button("×", () => this.close(), "cp-close");
    close.setAttribute("aria-label", "关闭厦园同行");
    const title = group(
      "cp-title",
      el("strong", "厦园同行"),
      el("span", "XIAMEN  ·  SIMING"),
      close,
    );
    this.alert.hidden = true;
    this.alert.setAttribute("role", "status");
    this.tabs.setAttribute("aria-label", "厦园同行栏目");
    for (const k of Object.keys(headings) as (keyof typeof headings)[]) {
      const b = button(headings[k], () => this.show(k));
      b.dataset.tab = k;
      this.tabs.append(b);
    }
    dialog.append(title, this.tabs, this.body, this.alert);
    dialog.addEventListener("close", () => {
      this.free();
      this.alert.hidden = true;
      this.pageId++;
    });
    document.body.append(dialog);
  }
  close() {
    this.dialog.close();
  }
  private free() {
    this.directory.clear();
    for (const url of this.photos) URL.revokeObjectURL(url);
    this.photos = [];
  }
  notice(text: string) {
    this.alert.textContent = text;
    this.alert.hidden = false;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => (this.alert.hidden = true), 3500);
  }
  show(page: Page, s?: Site, trail?: TrailStop) {
    if (page === "site" && this.page !== "site") this.from = this.isOpen ? this.page : "book";
    this.page = page;
    this.place = s;
    this.trail = trail;
    this.free();
    this.pageId++;
    this.body.replaceChildren();
    this.dialog.dataset.section = page;
    for (const tab of this.tabs.children)
      tab.setAttribute(
        "aria-pressed",
        String((tab as HTMLElement).dataset.tab === (page === "site" ? this.from : page)),
      );
    switch (page) {
      case "friends":
        this.directory.render();
        this.classroomInvitation();
        break;
      case "book":
        this.passport();
        break;
      case "site":
        if (s) this.site(s);
        break;
      case "trails":
        this.trails();
        break;
      case "boards":
        this.boards();
        break;
      case "album":
        void this.album();
        break;
    }
    this.body.scrollTop = 0;
    if (!this.isOpen) this.dialog.showModal();
  }
  private classroomInvitation() {
    const physics = this.campus.input.physics;
    if (!physics?.invitation()) return;
    const id = this.pageId;
    const fallback = el("textarea");
    fallback.setAttribute("aria-label", "203 教室邀请内容");
    fallback.rows = 5;
    fallback.readOnly = true;
    fallback.hidden = true;
    const copy = button(
      "复制 203 教室邀请",
      async () => {
        const invitation = physics.invitation();
        if (!invitation) return this.notice("已离开 203 教室");
        const url =
          this.link.connected && this.link.me
            ? this.link.url
            : new URL("/?scene=haiyun-courts&angle=1", location.origin).href;
        const text = invitation + "\n" + url;
        try {
          await navigator.clipboard.writeText(text);
          if (id !== this.pageId) return;
          fallback.hidden = true;
          this.notice("已复制教室、楼层和步行路线");
        } catch {
          if (id !== this.pageId) return;
          fallback.value = text;
          fallback.hidden = false;
          fallback.focus();
          fallback.select();
          this.notice("请复制选中的邀请内容");
        }
      },
      "primary",
    );
    this.body.prepend(
      group("cp-inline", label("大学物理", "教学楼 2 楼 · 203 教室"), copy),
      fallback,
    );
  }
  private refresh() {
    const pos = this.body.scrollTop;
    this.show(this.page, this.place, this.trail);
    this.body.scrollTop = pos;
  }
  update(msg: Down | { type: "status" }) {
    if (!this.isOpen) return;
    switch (msg.type) {
      case "status":
      case "hello":
      case "name":
        this.refresh();
        break;
      case "mark":
        if (this.page === "site" || this.page === "book") this.refresh();
        break;
      case "stats":
        if (this.page === "site" && msg.report.site === this.place?.key) this.stats(msg.report);
        break;
      case "ranking":
        if (this.page === "boards" && msg.board === this.board) this.scores(msg.rows);
        break;
      default:
        if (this.page === "friends") this.directory.update(msg);
    }
  }
  private ticket(s: Site, trail?: TrailStop) {
    const mark = this.book.marks.get(s.key);
    const row = button("", () => this.show("site", s, trail), "cp-ticket");
    const stamp = el("span", mark?.together ? "双" : mark ? "印" : "◇", "cp-stamp");
    if (mark) row.classList.add("visited");
    if (mark?.together) row.classList.add("double");
    const detail =
      !mark && s.key === haiyunWestArchiveReference.legacyKey
        ? "历史参照 · 无独立入口"
        : mark
          ? formatDay(mark.at) + (mark.online ? "" : activeAccount() ? " · 个人" : " · 本机")
          : trail
            ? "未打卡"
            : region(s) + " · " + (isUnverifiedBuildingName(s) ? "楼外记录" : s.kind);
    row.append(stamp, label(passportSiteName(s), detail), el("span", "›"));
    return row;
  }
  private passport() {
    const marks = this.book.marks;
    const { main, references, mainCollected, referenceCollected } = this.book.collection;
    const progress = el("progress");
    progress.max = main.length;
    progress.value = mainCollected;
    progress.setAttribute("aria-label", "收集进度");
    const counter = label(
      "思明 · 打卡护照",
      "主要地点 " + mainCollected + " / " + main.length + " · 含 1 项历史参照",
    );
    const badge = el("span", this.book.title || "初来厦园", "cp-badge");
    this.body.append(group("cp-inline", counter, badge), progress);
    if (activeAccount())
      this.body.append(
        info("个人印章随账号进度保存。游客导入和单人打卡不计入榜单，在场时在线打卡即可上榜。"),
      );
    else if (!this.link.connected)
      this.body.append(info("单人打卡只保存在本机。再次在线到访并打卡即可上榜。"));
    const equipment = button("", () => this.show("site", byKey.get(waterCentre)!), "cp-water-link");
    equipment.append(
      label(
        "水上载具",
        marks.has(waterCentre)
          ? "切换摩托艇、皮划艇和桨板"
          : "到水上运动中心打卡，解锁皮划艇和桨板",
      ),
      el("span", "›"),
    );
    this.body.append(equipment);
    const nearby = this.campus.closeBy.filter((site) => !isUnverifiedBuildingName(site));
    if (nearby.length) {
      this.body.append(head("就在身边"));
      for (const s of nearby) this.body.append(this.ticket(s));
    }
    if (marks.size) this.body.append(head("我的足迹"), this.map());
    const search = input("搜索打卡点", "搜索楼名、景点或编号");
    search.type = "search";
    search.value = this.siteQuery;
    const area = el("select");
    area.setAttribute("aria-label", "按片区查找");
    const visibleSites = () => (this.exteriorRecords ? references : main);
    const searchable = [...main, ...references];
    const drawAreas = () => {
      area.replaceChildren(new Option("所有片区", ""));
      for (const r of regions) {
        const entries = visibleSites().filter((s) => region(s) === r);
        const count = entries.filter((s) => marks.has(s.key)).length;
        area.add(new Option(r + " " + count + "/" + entries.length, r));
      }
      area.value = this.district;
    };
    const list = el("div", "", "cp-tickets"),
      filters = group("cp-inline");
    const showCollection = (exteriors: boolean) => {
      this.exteriorRecords = exteriors;
      search.value = "";
      drawAreas();
      filter();
    };
    const primary = button("主要地点", () => showCollection(false));
    const exterior = button("楼外记录 " + referenceCollected + "/" + references.length, () =>
      showCollection(true),
    );
    const collections = group("cp-inline cp-record-types", primary, exterior);
    collections.setAttribute("role", "group");
    collections.setAttribute("aria-label", "护照记录类别");
    const draw = () => {
      const q = search.value.normalize("NFKC").trim().toLowerCase();
      const found = (q ? searchable : visibleSites()).filter(
        (s) =>
          (!this.district || region(s) === this.district) &&
          (!q ||
            [
              s.name,
              passportSiteName(s),
              s.key,
              ...(numberedBuildingReference(s)?.aliases ?? []),
              ...(haiyunEastDescription(s.key)?.aliases ?? []),
              ...(haiyunWestDescription(s.key)?.aliases ?? []),
              ...(s.key === haiyunWestArchiveReference.legacyKey
                ? haiyunWestArchiveReference.aliases
                : []),
            ].some((name) => name.normalize("NFKC").toLowerCase().includes(q))) &&
          (this.filter === "全部" ||
            (this.filter === "已打卡"
              ? marks.has(s.key)
              : !marks.has(s.key) && s.key !== haiyunWestArchiveReference.legacyKey)),
      );
      if (this.start >= found.length) this.start = 0;
      list.replaceChildren(...found.slice(this.start, this.start + 12).map((s) => this.ticket(s)));
      if (!found.length) list.append(empty("没有符合条件的地点"));
      else if (found.length > 12)
        list.append(
          pager(this.start, found.length, 12, (n) => {
            this.start = n;
            draw();
            filters.scrollIntoView({ block: "start" });
          }),
        );
      for (const b of filters.children)
        b.setAttribute("aria-pressed", String(b.textContent === this.filter));
      primary.setAttribute("aria-pressed", String(!this.exteriorRecords));
      exterior.setAttribute("aria-pressed", String(this.exteriorRecords));
    };
    const filter = () => {
      this.district = area.value;
      this.siteQuery = search.value;
      this.start = 0;
      draw();
    };
    for (const k of ["全部", "未打卡", "已打卡"])
      filters.append(
        button(k, () => {
          this.filter = k;
          filter();
        }),
      );
    search.oninput = area.onchange = filter;
    this.body.append(collections, group("cp-inline", search, area), filters, list);
    drawAreas();
    draw();
  }
  private map() {
    const canvas = el("canvas");
    canvas.width = 980;
    canvas.height = 480;
    canvas.setAttribute("aria-label", "按首次打卡顺序连接的校园足迹，选择印章可查看详情");
    const ctx = canvas.getContext("2d")!;
    const background = cachedMap(this.g);
    const scale = 0.25;
    const px = (x: number) => (x + 2250) * scale,
      pz = (z: number) => (z + 1120) * scale;
    ctx.fillStyle = "#144960";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(
      background,
      px(-1900),
      pz(-1000),
      background.width * scale,
      background.height * scale,
    );
    const trail = [...this.book.marks.values()]
      .sort((a, b) => a.at - b.at)
      .map((m) => byKey.get(m.site)!);
    ctx.strokeStyle = "#ffeab8";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    for (const s of trail) ctx.lineTo(px(s.x), pz(s.z));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#592a12";
    for (const s of trail) {
      ctx.fillStyle = this.book.marks.get(s.key)?.together ? "#6fffe4" : "#ffd16a";
      ctx.beginPath();
      ctx.arc(px(s.x), pz(s.z), 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    canvas.onclick = (e) => {
      const r = canvas.getBoundingClientRect();
      const d = (s: Site) =>
        Math.hypot(
          px(s.x) - ((e.clientX - r.left) * canvas.width) / r.width,
          pz(s.z) - ((e.clientY - r.top) * canvas.height) / r.height,
        );
      const s = trail.sort((a, b) => d(a) - d(b))[0];
      if (s && d(s) < 36) this.show("site", s);
    };
    return canvas;
  }
  private async walkTrail(trail: TrailStop, actions: HTMLElement) {
    if (trail.loading) return;
    trail.loading = true;
    for (const button of actions.querySelectorAll("button")) button.disabled = true;
    const directory = await import("./campus-index").catch(() => undefined);
    trail.loading = false;
    // A status update rebuilds the panel but keeps the selected ticket.
    // Back, close and selecting another stop all withdraw this request.
    if (!this.isOpen || this.trail !== trail) return;
    if (!directory) {
      this.refresh();
      return this.notice("步行导航暂时不可用，请重试");
    }
    const { route, index } = trail;
    const start = (index: number) => {
      const site = route.sites[index]!;
      const place = directory.directoryPlaces.find((p) => p.key === site.key);
      const target = place
        ? directory.walkTarget(place)
        : {
            key: site.key,
            name: site.name,
            x: site.walkX,
            z: site.walkZ,
            entrance: { x: site.x, z: site.z },
          };
      const next = route.sites[index + 1];
      this.campus.input.followPoint(
        next ? { ...target, next: { name: next.name, start: () => start(index + 1) } } : target,
        false,
      );
    };
    this.close();
    start(index);
  }
  private site(s: Site) {
    const east = haiyunEastDescription(s.key);
    const west = haiyunWestDescription(s.key);
    const legacy = s.key === haiyunWestArchiveReference.legacyKey;
    const walkTarget = haiyunEastTarget(s.key) ?? haiyunWestTarget(s.key);
    const here = this.campus.closeBy.includes(s),
      mark = this.book.marks.get(s.key);
    const reference = numberedBuildingReference(s);
    const locationOnly = legacy || reference?.locationOnly === true;
    const kind = isUnverifiedBuildingName(s) ? "楼外记录" : s.kind;
    // On the water the next action is a transfer. Show all three craft
    // above the visit history and the button that returns to the dock.
    if (s.key === waterCentre && mark) this.equipment(true, here);
    const title = label(passportSiteName(s), region(s) + " · " + kind);
    this.body.append(
      group(
        "cp-inline",
        button("‹ 返回", () => this.show(this.from)),
        title,
      ),
    );
    if (legacy)
      this.body.append(
        info(haiyunWestArchiveReference.hint + " 请在鸟瞰图搜索海滨东区25。旧章保留。"),
      );
    if (west) this.body.append(info(west.access.hint));
    if (east) this.body.append(info(east.access.hint + " 定位编号 " + east.id + "。"));
    if (reference) this.body.append(info(reference.hint + " 编号 " + s.key.slice(-5) + "。"));
    if (mark)
      this.body.append(
        info(
          "首次打卡 · " +
            stampDate(mark.at) +
            (mark.name ? "　" + mark.name : "") +
            (mark.together ? "　✦ 结伴纪念章" : "") +
            (mark.online ? "" : activeAccount() ? "　个人印章 · 未上榜" : "　仅本机"),
        ),
      );
    const trail = this.trail;
    const actions = group(trail ? "cp-inline cp-trail-actions" : "cp-inline");
    if (here) {
      if (!locationOnly) {
        actions.append(
          button(mark?.online ? "再盖一枚" : "点击打卡", () => this.campus.stamp(s), "primary"),
        );
        if (this.link.connected) actions.append(button("邀请合影", () => this.campus.invite(s)));
      }
      actions.append(button("拍明信片", () => this.campus.framePhoto(s)));
    } else if (walkTarget) {
      if (!trail)
        actions.append(
          button(
            "步行导航",
            () => {
              this.close();
              this.campus.input.followPoint(walkTarget, false);
            },
            "primary",
          ),
        );
      if (!trail) actions.append(button("传送到楼外", () => this.campus.travel(s)));
    } else if (!locationOnly)
      actions.append(button("传送并打卡", () => this.campus.travel(s), trail ? "" : "primary"));
    if (trail) {
      const walk = button(
        "步行导航",
        () => void this.walkTrail(trail, actions),
        here ? "" : "primary",
      );
      if (here) actions.append(walk);
      else actions.prepend(walk);
      if (trail.loading)
        for (const button of actions.querySelectorAll("button")) button.disabled = true;
    }
    if (actions.childElementCount) this.body.append(actions);
    if (s.key === waterCentre && !mark) this.equipment(false, here);
    if (!this.link.connected) {
      if (!locationOnly) this.body.append(empty("联机后可查看足迹墙或邀请附近玩家合影。"));
      return;
    }
    this.body.append(
      info(
        locationOnly
          ? "历史打卡仅展示当时的昵称。"
          : "仅展示打卡时的昵称。重复打卡只计一人，合影可另得一枚结伴章。",
      ),
    );
    this.body.append(el("div", "正在查看访客记录…", "cp-stats"));
    this.link.send({ type: "info", site: s.key });
  }
  private equipment(unlocked: boolean, here: boolean) {
    const choices = group("cp-water");
    choices.setAttribute("role", "group");
    choices.setAttribute("aria-label", "选择水上载具");
    const guide = !unlocked
      ? here
        ? "在这里点击打卡，解锁皮划艇和桨板。"
        : "在水上运动中心打卡后，即可使用皮划艇和桨板。"
      : this.g.boating
        ? "选择后立即换乘。靠岸自动下艇。"
        : "选好后走入水中即可乘坐。靠岸自动下艇。";
    const kit = group("cp-water-kit", head("水上载具"));
    if (unlocked) kit.append(choices, info(guide));
    else kit.append(info(guide), choices);
    this.body.append(kit);
    for (const [id, name, description] of [
      [undefined, "摩托艇", "动力巡航"],
      ["kayak", "皮划艇", "坐姿 · 双头桨"],
      ["sup", "桨板", "站姿 · 单头桨"],
    ] as const) {
      const chosen = this.book.paddle === id;
      const locked = !!id && !unlocked;
      const pick = button("", () => void this.equip(id, name, pick));
      pick.dataset.craft = id ?? "jet";
      pick.disabled = locked;
      pick.setAttribute("aria-pressed", String(chosen));
      const art = el("span", "", "cp-hull");
      art.setAttribute("aria-hidden", "true");
      pick.append(
        art,
        label(name, description),
        el("span", locked ? "待解锁" : chosen ? "已选择" : "选择", "cp-choose"),
      );
      choices.append(pick);
    }
  }
  private equipRequest = 0;
  private async equip(id: Paddle | undefined, name: string, button: HTMLButtonElement) {
    if (button.hasAttribute("aria-busy") || (id && !this.book.marks.has(waterCentre))) return;
    const request = ++this.equipRequest;
    const page = this.pageId;
    const active = () => this.isOpen && request === this.equipRequest && page === this.pageId;
    if (id) {
      button.setAttribute("aria-busy", "true");
      try {
        await preparePaddle(id);
      } catch {
        if (active()) this.notice("载具暂时无法载入，请重试");
        return;
      } finally {
        button.removeAttribute("aria-busy");
      }
    }
    if (!active() || !this.book.selectPaddle(id)) return;
    this.close();
    this.campus.say(
      (this.g.boating ? "已换乘" : "已选择") +
        name +
        (this.g.boating ? " · 靠岸自动下艇" : " · 入水自动乘坐") +
        (this.book.stored ? "" : " · 仅本次"),
    );
  }
  private stats(report: SiteReport) {
    const box = this.body.querySelector(".cp-stats");
    if (!box) return;
    const tally = group(
      "cp-tally",
      label(String(report.total), "人打过卡"),
      label(String(report.recent), "近 24 小时来过"),
      label(String(report.here), "正在附近"),
    );
    box.replaceChildren(
      tally,
      group(
        "cp-inline",
        head("最近打卡"),
        button("刷新", () => this.link.send({ type: "info", site: report.site })),
      ),
    );
    if (!report.latest.length)
      box.append(
        empty(
          this.place && numberedBuildingReference(this.place)?.locationOnly
            ? "暂无历史打卡"
            : "留下这里的第一枚印章吧",
        ),
      );
    for (const person of report.latest)
      box.append(
        group(
          "cp-row",
          el("b", person.name + (person.together ? " · 同行" : "")),
          hint(stampDate(person.at)),
        ),
      );
  }
  private trails() {
    this.body.append(head("我的纪念章"));
    const badges = group("cp-badges");
    for (const b of this.book.badges) {
      const choose = button("", () => {
        this.book.title = this.book.title === b.title ? "" : b.title;
        this.book.save();
        this.refresh();
      });
      choose.disabled = !b.open;
      choose.setAttribute("aria-pressed", String(this.book.title === b.title));
      choose.append(
        label(
          b.open ? b.title : b.hint.startsWith("隐藏") ? "待发现" : b.title,
          this.book.title === b.title ? "称号使用中" : b.hint,
        ),
      );
      badges.append(choose);
    }
    this.body.append(badges);
    const enabled = this.book.marks.size >= 3;
    const paint = button(
      "预览木棉红",
      () => {
        this.close();
        this.campus.input.openReward?.();
      },
      "primary",
    );
    this.body.append(
      group(
        "cp-row",
        label(
          "长风限定 · 木棉红",
          enabled ? "已集齐印章 · 在角色装扮中使用" : "集齐 3 枚印章即可解锁",
        ),
        paint,
      ),
    );
    for (const r of routes) {
      const count = r.sites.filter((s) => this.book.marks.has(s.key)).length;
      this.body.append(head(r.title + "　" + count + " / " + r.sites.length), hint(r.legend));
      const group = el("div", "", "cp-tickets");
      for (const [index, site] of r.sites.entries())
        group.append(this.ticket(site, { route: r, index }));
      this.body.append(group);
    }
  }
  private requestRank() {
    const box = this.body.querySelector(".cp-ranking");
    if (!box) return;
    box.replaceChildren(empty(this.link.connected ? "正在读榜…" : "联机后可以查看校园排行"));
    if (this.link.connected) this.link.send({ type: "rank", board: this.board });
  }
  private boards() {
    const select = el("select");
    select.setAttribute("aria-label", "排行榜");
    for (const [k, value] of Object.entries(boardNames)) select.add(new Option(value, k));
    select.value = this.board;
    select.onchange = () => {
      this.board = select.value as BoardKey;
      this.show("boards");
    };
    const meanings = {
      all: "累计首次打卡的地点数",
      week: "过去 7 天首次打卡的地点数",
      team: "合影打卡的不同地点数",
      places: "每个地点累计打卡人数",
      today: "过去 24 小时的独立访客数",
    };
    this.body.append(
      group(
        "cp-inline",
        select,
        button("刷新", () => this.requestRank()),
      ),
      info(meanings[this.board] + " · 前 50 名 · 每 30 秒更新，繁忙时最多延迟 2 分钟"),
      el("div", "", "cp-ranking"),
    );
    this.requestRank();
  }
  private scores(rows: Score[]) {
    const box = this.body.querySelector(".cp-ranking");
    if (!box) return;
    box.replaceChildren();
    if (!rows.length) box.append(empty("还没有记录，去探索第一站吧"));
    for (const [i, row] of rows.entries()) {
      const site = byKey.get(row.key);
      const reference = site && numberedBuildingReference(site);
      const title =
        (reference?.displayName ?? row.name) + (row.key === this.link.me?.id ? " · 我" : "");
      const name = site ? button(title, () => this.show("site", site)) : el("b", title);
      box.append(
        group(
          "cp-row",
          el("span", String(i + 1).padStart(2, "0"), "cp-rank"),
          name,
          el("strong", String(row.score)),
        ),
      );
    }
  }
  private async album() {
    this.body.append(info("明信片仅保存在当前浏览器。清除站点数据前请先下载留念。"));
    if (this.campus.closeBy[0]) {
      const site = this.campus.closeBy[0];
      this.body.append(
        group(
          "cp-inline",
          label(passportSiteName(site), "当前地点"),
          button("拍明信片", () => this.campus.framePhoto(site), "primary"),
        ),
      );
    }
    const n = this.pageId;
    try {
      const { cards, discard } = await import("./postcards");
      const all = await cards();
      if (n !== this.pageId) return;
      if (!all.length) this.body.append(empty("靠近一个地点，独自取景或邀请伙伴合影"));
      for (const c of all) {
        const img = el("img");
        const url = URL.createObjectURL(c.image);
        this.photos.push(url);
        img.src = url;
        img.alt = c.name + (c.team ? " · 同行合影" : " · 留影");
        img.loading = "lazy";
        const download = el("a", "下载");
        download.download = c.name + "-" + c.at + ".jpg";
        download.href = url;
        const remove = button("删除", () => {
          if (remove.textContent !== "确认删除") {
            remove.textContent = "确认删除";
            return;
          }
          void discard(c.id)
            .then(() => this.refresh())
            .catch(() => this.notice("暂时无法删除，请重试"));
        });
        this.body.append(
          group(
            "cp-card",
            img,
            group("cp-inline", label(c.name, stampDate(c.at)), download, remove),
          ),
        );
      }
    } catch {
      this.notice("相册暂不可用，请稍后重试");
    }
  }
}
