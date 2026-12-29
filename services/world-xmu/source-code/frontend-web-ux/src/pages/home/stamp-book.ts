import { activeAccount } from "./account-state";
import { haiyunWestArchiveReference } from "./haiyun-west-descriptions";
import { chemistryBuildingOrder, chemistryGroup } from "./chemistry-directory";
import { passportCollection } from "./numbered-building-presentation";
import { isPaddle, waterCentre, type Paddle, type Mark } from "@libraries/xmu-multiplayer/protocol";
import { legacySites, byKey, sites, type Site } from "../../../../backend-service/social-sites";

const key = "siming.passport.v1";
export const routes = [
  { title: "红砖与飞檐", legend: "沿校门走进百年厦园", places: [0, 6, 2, 7, 9] },
  { title: "一池山海", legend: "从湖畔出发，向大海走去", places: [1, 13, 19, 16, 5] },
  { title: "穿过凤凰花开", legend: "从三家村到海韵", places: [12, 15, 14, 18, 17] },
].map((r) => ({ ...r, sites: r.places.map((i) => byKey.get(legacySites[i]!)!) }));
export const region = (s: Site) =>
  chemistryBuildingOrder.has(s.key)
    ? chemistryGroup
    : s.x > 500
      ? "海韵片区"
      : s.x > 90
        ? "海滨片区"
        : s.x < -1020
          ? "演武片区"
          : s.z < -405
            ? "凌云片区"
            : s.z > 80
              ? "白城片区"
              : "思明中心";
export const regions = [...new Set(sites.map(region))];
export const stampDate = (time: number) =>
  new Date(time + 8 * 3600000).toISOString().slice(0, 16).replace("T", " ");
export const formatDay = (time: number) => stampDate(time).slice(0, 10).replaceAll("-", ".");
export type Stamp = Mark & { online?: boolean; name?: string };
export class StampBook {
  readonly marks = new Map<string, Stamp>();
  // A preference alone is never an unlock. The passport owns the award,
  // independently of the legacy travel log, save imports and map pins.
  private preferred?: Paddle;
  get paddle() {
    return this.marks.has(waterCentre) ? this.preferred : undefined;
  }
  selectPaddle(choice?: Paddle) {
    if (choice !== undefined && (!isPaddle(choice) || !this.marks.has(waterCentre))) return false;
    this.preferred = choice;
    this.save();
    return true;
  }
  title = "";
  color = 0;
  stored = true;
  constructor() {
    this.load();
  }
  load() {
    this.marks.clear();
    this.preferred = undefined;
    this.title = "";
    this.color = 0;
    try {
      const account = activeAccount();
      const data = account?.passport ?? JSON.parse(localStorage.getItem(key) ?? "{}");
      for (const m of data.marks ?? [])
        if (m && byKey.has(m.site) && Number.isFinite(m.at) && Math.abs(m.at) < 8e15)
          this.marks.set(m.site, { ...m });
      if (isPaddle(data.paddle) && this.marks.has(waterCentre)) this.preferred = data.paddle;
      if (typeof data.title === "string") this.title = data.title;
      if (Number.isInteger(data.color)) this.color = data.color;
    } catch {
      /* No persistent storage. */
    }
  }
  save() {
    try {
      const account = activeAccount();
      if (account) {
        // Private stamps exclude the transient online flag. Key order in a
        // previous save must not turn a hello into a new checkpoint.
        const { marks, title, color, paddle } = account.passport;
        const previous = JSON.stringify({ marks, title, color, paddle });
        account.passport = {
          marks: [...this.marks.values()].map(({ site, at, together, name }) => ({
            site,
            at,
            together,
            name,
          })),
          title: this.title,
          color: this.color,
          paddle: this.paddle,
        };
        if (JSON.stringify(account.passport) !== previous)
          window.dispatchEvent(new Event("siming-progress"));
        this.stored = true;
        return;
      }
      localStorage.setItem(
        key,
        JSON.stringify({
          marks: [...this.marks.values()],
          title: this.title,
          color: this.color,
          paddle: this.paddle,
        }),
      );
      this.stored = true;
    } catch {
      this.stored = false;
    }
  }
  add(m: Stamp, online = false) {
    const old = this.marks.get(m.site);
    this.marks.set(m.site, {
      site: m.site,
      at: Math.min(old?.at ?? m.at, m.at),
      together: !!old?.together || m.together,
      online: online || !!old?.online,
      name: old && old.at <= m.at ? old.name : m.name,
    });
  }
  merge(server: Mark[]) {
    // Local postcards and first dates survive a lost cookie, but public
    // scores are only awarded to the active server identity.
    for (const m of this.marks.values()) m.online = false;
    for (const mark of server) if (byKey.has(mark.site)) this.add(mark, true);
    this.save();
  }
  get collection() {
    return passportCollection(sites, this.marks);
  }
  get badges() {
    const marks = [...this.marks.values()];
    const byRoute = routes.map((r) => r.sites.every((s) => this.marks.has(s.key)));
    // Keep the historic W01 row and first-visit dates in the catalogue. Its
    // footprint belongs to Haibin East 25, so it has no separate stamp today.
    const complete = this.collection.main.every(
      ({ key }) => key === haiyunWestArchiveReference.legacyKey || this.marks.has(key),
    );
    return [
      { title: "厦园初见", hint: "收集第一枚印章", open: marks.length > 0 },
      { title: "同窗旅人", hint: "完成一次多人合影", open: marks.some((m) => m.together) },
      { title: "逐浪者", hint: "走完一池山海路线", open: byRoute[1] },
      { title: "嘉庚寻踪", hint: "走完红砖与飞檐路线", open: byRoute[0] },
      { title: "凤凰花使", hint: "走完穿过凤凰花开路线", open: byRoute[2] },
      {
        title: "夜游白鹭",
        hint: "隐藏 · 夜幕下的校园",
        open: marks.some((m) => (new Date(m.at).getUTCHours() + 8) % 24 >= 20),
      },
      {
        title: "山海知己",
        hint: `隐藏 · ${regions.length} 个片区都有足迹`,
        open: new Set(marks.map((m) => region(byKey.get(m.site)!))).size === regions.length,
      },
      { title: "全景收藏家", hint: "集齐可打卡的主要地点印章，不含历史参照", open: complete },
    ];
  }
}
