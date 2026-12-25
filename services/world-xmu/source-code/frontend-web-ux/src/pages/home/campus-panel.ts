import type { CampusLife } from "./campus-life";
import { byKey, sites, type Site } from "../../../../backend-service/social-sites";
import {
  boardNames,
  cleanName,
  pageSize,
  type BoardKey,
  type Down,
  type Person,
  type SiteReport,
  type Score,
} from "../../../../backend-service/social-protocol";
import { routes, formatDay, region, regions, stampDate } from "./stamp-book";
import { cachedMap } from "./atlas";
import "./campus-panel.css";

const headings = { friends: "玩家", book: "护照", trails: "路线", boards: "排行", album: "相册" };
export type Page = keyof typeof headings | "site";
const el = <T extends keyof HTMLElementTagNameMap>(tag: T, text = "", cls = "") => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
function button(title: string, action: () => void, cls = "") {
  const b = el("button", title, cls);
  b.type = "button";
  b.onclick = action;
  return b;
}
function input(label: string, placeholder: string, max = 40) {
  const field = el("input");
  field.placeholder = placeholder;
  field.maxLength = max;
  field.setAttribute("aria-label", label);
  field.autocomplete = "off";
  return field;
}
const group = (cls: string, ...children: HTMLElement[]) => {
  const box = el("div", "", cls);
  box.append(...children);
  return box;
};
const hint = (copy: string) => el("small", copy);
const label = (title: string, copy: string) => group("cp-label", el("b", title), hint(copy));
const head = (text: string) => el("h3", text);
const info = (msg: string) => el("p", msg, "cp-info");
const empty = (msg: string) => el("p", msg, "cp-empty");
const pageText = (offset: number, total: number, size: number) =>
  total ? offset + 1 + "–" + Math.min(offset + size, total) + " / " + total : "0";
const km = (d: number) => (d > 999 ? (d / 1000).toFixed(1) + " km" : Math.round(d) + " m");

export class CampusPanel {
  private dialog = el("dialog");
  private body = el("section");
  private alert = el("output");
  private tabs = el("nav");
  private timer?: number;
  private searchTimer?: number;
  private page: Page = "book";
  private place?: Site;
  private board: BoardKey = "all";
  private playerList?: Extract<Down, { type: "players" }>;
  private q = "";
  private offset = 0;
  private siteQuery = "";
  private district = "";
  private filter = "全部";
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
    clearTimeout(this.searchTimer);
    for (const url of this.photos) URL.revokeObjectURL(url);
    this.photos = [];
  }
  notice(text: string) {
    this.alert.textContent = text;
    this.alert.hidden = false;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => (this.alert.hidden = true), 3500);
  }
  show(page: Page, s?: Site) {
    if (page === "site" && this.page !== "site") this.from = this.isOpen ? this.page : "book";
    this.page = page;
    this.place = s;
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
        this.friends();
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
  private refresh() {
    const pos = this.body.scrollTop;
    this.show(this.page, this.place);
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
      case "players":
        if (this.page !== "friends" || this.q !== msg.q || this.offset !== msg.offset) return;
        this.playerList = msg;
        this.directory();
        break;
      case "peers":
        if (this.page === "friends") this.directory();
        break;
      case "total":
        if (this.page === "friends") {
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
  private friends() {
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
        if (!value) return this.notice("请用 1–14 个汉字、字母或数字，可加空格、·、_、-");
        this.link.send({ type: "rename", name: value });
      };
      name.onkeydown = (e) => {
        if (e.key === "Enter" && !e.isComposing) save();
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
        "在线时会公开昵称、ID 和游戏位置。打卡时的昵称会出现在记录中。切换单人后仍可探索和拍照。",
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
      this.notice("邀请链接已复制");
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
    const a = this.g.subject;
    const dist = peer ? " · " + km(Math.hypot(peer.x - a.x, peer.z - a.z)) : "";
    const row = group(
      "cp-row",
      label((inviter === p.id ? "邀请人 · " : "") + (peer?.name ?? p.name), p.id + dist),
    );
    const choose = (action: "pin" | "remove" | "show" | "hide") => {
      const error = this.link.choose(p, action);
      if (error) return this.notice(error);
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
            if (latest) this.campus.travel(latest);
            else this.notice("伙伴已离开");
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
        this.pager(this.offset, list.total, pageSize, (n) => {
          this.offset = n;
          this.list();
        }),
      );
  }
  private pager(start: number, total: number, size: number, go: (n: number) => void) {
    const back = button("上一页", () => go(Math.max(0, start - size)));
    const next = button("下一页", () => go(start + size));
    back.disabled = start === 0;
    next.disabled = start + size >= total;
    return group("cp-inline pager", back, hint(pageText(start, total, size)), next);
  }
  private ticket(s: Site, short = false) {
    const mark = this.book.marks.get(s.key);
    const row = button("", () => this.show("site", s), "cp-ticket");
    const stamp = el("span", mark?.together ? "双" : mark ? "印" : "◇", "cp-stamp");
    if (mark) row.classList.add("visited");
    if (mark?.together) row.classList.add("double");
    const detail = mark
      ? formatDay(mark.at) + (mark.online ? "" : " · 本机")
      : short
        ? "未打卡"
        : region(s) + " · " + s.kind;
    row.append(stamp, label(s.name, detail), el("span", "›"));
    return row;
  }
  private passport() {
    const marks = this.book.marks;
    const progress = el("progress");
    progress.max = sites.length;
    progress.value = marks.size;
    progress.setAttribute("aria-label", "收集进度");
    const counter = label("思明 · 打卡护照", "已收集 " + marks.size + " / " + sites.length + " 枚");
    const badge = el("span", this.book.title || "初来厦园", "cp-badge");
    this.body.append(group("cp-inline", counter, badge), progress);
    if (!this.link.connected)
      this.body.append(info("单人打卡只保存在本机。再次在线到访并打卡即可上榜。"));
    if (this.campus.closeBy.length) {
      this.body.append(head("就在身边"));
      for (const s of this.campus.closeBy) this.body.append(this.ticket(s));
    }
    if (marks.size) this.body.append(head("我的足迹"), this.map());
    this.body.append(head("找一栋楼，收一枚章"));
    const search = input("搜索打卡点", "搜索楼名、景点或编号");
    search.type = "search";
    search.value = this.siteQuery;
    const area = el("select");
    area.setAttribute("aria-label", "按片区查找");
    for (const r of ["", ...regions]) {
      const group = sites.filter((s) => region(s) === r);
      area.add(
        new Option(
          r
            ? r + " " + group.filter((s) => marks.has(s.key)).length + "/" + group.length
            : "所有片区",
          r,
        ),
      );
    }
    area.value = this.district;
    const list = el("div", "", "cp-tickets"),
      filters = group("cp-inline");
    const draw = () => {
      const q = search.value.trim().toLowerCase();
      const found = sites.filter(
        (s) =>
          (!this.district || region(s) === this.district) &&
          (!q || s.name.toLowerCase().includes(q) || s.key.includes(q)) &&
          (this.filter === "全部" || marks.has(s.key) === (this.filter === "已打卡")),
      );
      if (this.start >= found.length) this.start = 0;
      list.replaceChildren(...found.slice(this.start, this.start + 12).map((s) => this.ticket(s)));
      if (!found.length) list.append(empty("没有符合条件的地点"));
      else if (found.length > 12)
        list.append(
          this.pager(this.start, found.length, 12, (n) => {
            this.start = n;
            draw();
            filters.scrollIntoView({ block: "start" });
          }),
        );
      for (const b of filters.children)
        b.setAttribute("aria-pressed", String(b.textContent === this.filter));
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
    this.body.append(group("cp-inline", search, area), filters, list);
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
  private site(s: Site) {
    const here = this.campus.closeBy.includes(s),
      mark = this.book.marks.get(s.key);
    const title = label(s.name, region(s) + "  /  " + s.kind);
    this.body.append(
      group(
        "cp-inline",
        button("‹ 返回", () => this.show(this.from)),
        title,
      ),
    );
    if (mark)
      this.body.append(
        info(
          "首次打卡 · " +
            stampDate(mark.at) +
            (mark.together ? "　✦ 结伴纪念章" : "") +
            (mark.online ? "" : "　仅本机"),
        ),
      );
    const actions = group("cp-inline");
    if (here) {
      actions.append(
        button(mark?.online ? "再盖一枚" : "点击打卡", () => this.campus.stamp(s), "primary"),
      );
      if (this.link.connected) actions.append(button("邀请合影", () => this.campus.invite(s)));
      actions.append(button("拍明信片", () => this.campus.framePhoto(s)));
    } else actions.append(button("传送并打卡", () => this.campus.travel(s), "primary"));
    this.body.append(actions);
    if (!this.link.connected) {
      this.body.append(empty("联机后可查看足迹墙或邀请附近玩家合影。"));
      return;
    }
    this.body.append(info("仅展示打卡时的昵称。重复打卡只计一人，合影可另得一枚结伴章。"));
    this.body.append(el("div", "正在查看访客记录…", "cp-stats"));
    this.link.send({ type: "info", site: s.key });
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
    if (!report.latest.length) box.append(empty("留下这里的第一枚印章吧"));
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
      this.book.color ? "恢复原涂装" : "穿上木棉红",
      () => {
        this.g.rewardFinish = this.book.color = this.book.color ? 0 : 3;
        this.book.save();
        this.campus.input.refreshOptions();
        this.notice(this.book.color ? "已装备 · 使用长风机甲时可见" : "已恢复原涂装");
        this.refresh();
      },
      "primary",
    );
    paint.disabled = !enabled;
    this.body.append(
      group(
        "cp-row",
        label("长风限定 · 木棉红", enabled ? "已解锁" : "集齐 3 枚印章即可解锁"),
        paint,
      ),
    );
    for (const r of routes) {
      const count = r.sites.filter((s) => this.book.marks.has(s.key)).length;
      this.body.append(head(r.title + "　" + count + " / " + r.sites.length), hint(r.legend));
      const group = el("div", "", "cp-tickets");
      for (const site of r.sites) group.append(this.ticket(site, true));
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
      const title = row.name + (row.key === this.link.me?.id ? " · 我" : "");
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
          label(site.name, "当前地点"),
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
