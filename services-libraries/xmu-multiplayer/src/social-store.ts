import { Database } from "bun:sqlite";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Motion } from "./social-protocol";
import type { BoardKey, Mark, Person, Score, SiteReport } from "./social-protocol";

const day = 86400000;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const nicknames = ["白鹭", "木棉", "海风", "鼓浪", "芙蓉", "落霞", "凌云", "星海"];
type Stored = { site: string; at: number; teamAt: number | null };
const unpack = (s: Stored): Mark => ({ site: s.site, at: s.at, together: s.teamAt !== null });

// A campus without a catalogue participates in presence and chat only.
export type StampSites = {
  name(key: string): string | undefined;
  near(key: string, point: Motion): boolean;
};
export function socialStore(directory: string, sites?: StampSites) {
  mkdirSync(directory, { recursive: true });
  const db = new Database(join(directory, "campus.sqlite"), { create: true, strict: true });
  db.run("PRAGMA journal_mode=WAL");
  db.run("PRAGMA synchronous=NORMAL");
  db.run("PRAGMA cache_size=-2048");
  db.run("PRAGMA busy_timeout=400");
  db.run(`
 CREATE TABLE IF NOT EXISTS people(id TEXT PRIMARY KEY, tokenHash TEXT NOT NULL UNIQUE, name TEXT NOT NULL, stamps INTEGER NOT NULL DEFAULT 0, teams INTEGER NOT NULL DEFAULT 0, stampName TEXT, teamName TEXT);
 CREATE TABLE IF NOT EXISTS stamps(site TEXT NOT NULL, owner TEXT NOT NULL, at INTEGER NOT NULL, name TEXT NOT NULL,
 teamAt INTEGER, teamName TEXT, teamId TEXT, lastAt INTEGER NOT NULL, PRIMARY KEY(site,owner)) WITHOUT ROWID;
 CREATE INDEX IF NOT EXISTS mine ON stamps(owner,at);
 CREATE INDEX IF NOT EXISTS wall ON stamps(site,lastAt DESC);
 CREATE INDEX IF NOT EXISTS fresh ON stamps(at,owner);
 CREATE INDEX IF NOT EXISTS most ON people(stamps DESC,id);
 CREATE INDEX IF NOT EXISTS teams ON people(teams DESC,id);
 CREATE TABLE IF NOT EXISTS destinations(site TEXT PRIMARY KEY,total INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS visits(site TEXT NOT NULL, owner TEXT NOT NULL, seen INTEGER NOT NULL, PRIMARY KEY(site,owner)) WITHOUT ROWID;
 CREATE INDEX IF NOT EXISTS expiry ON visits(seen);
 CREATE INDEX IF NOT EXISTS arrivals ON visits(site,seen);`);
  const find = db.query<Person, [string]>("SELECT id,name FROM people WHERE tokenHash=?");
  const add = db.query("INSERT OR IGNORE INTO people (id,tokenHash,name) VALUES (?,?,?)");
  const rename = db.query("UPDATE people SET name=? WHERE id=?");
  const mine = db.query<Stored, [string]>("SELECT site,at,teamAt FROM stamps WHERE owner=?");
  const entry = db.query<Stored, [string, string]>(
    "SELECT site,at,teamAt FROM stamps WHERE owner=? AND site=?",
  );
  const record = db.query(
    "INSERT OR IGNORE INTO stamps(site,owner,at,name,lastAt) VALUES(?,?,?,?,?)",
  );
  const team = db.query(
    "UPDATE stamps SET teamAt=?,teamName=?,teamId=?,lastAt=? WHERE site=? AND owner=? AND teamId IS NULL",
  );
  const addScore = db.query(
    "UPDATE people SET stamps=stamps+?, teams=teams+?, stampName=coalesce(?,stampName), teamName=coalesce(?,teamName) WHERE id=?",
  );
  const total = db.query(
    "INSERT INTO destinations VALUES(?,1) ON CONFLICT(site) DO UPDATE SET total=total+1",
  );
  const visit = db.query(
    "INSERT INTO visits VALUES(?,?,?) ON CONFLICT(site,owner) DO UPDATE SET seen=excluded.seen WHERE seen<excluded.seen-60000",
  );
  const gc = db.query(
    "DELETE FROM visits WHERE (site,owner) IN (SELECT site,owner FROM visits WHERE seen<=? LIMIT 128)",
  );
  const count = db.query<{ n: number }, [string]>(
    "SELECT total AS n FROM destinations WHERE site=?",
  );
  const recent = db.query<{ n: number }, [string, number]>(
    "SELECT COUNT(*) AS n FROM visits WHERE site=? AND seen>?",
  );
  // The wall never joins the live profile. A later rename cannot alter history.
  const latest = db.query<{ name: string; at: number; team: number }, [string]>(
    "SELECT coalesce(teamName,name) AS name,lastAt AS at,teamAt IS NOT NULL AS team FROM stamps WHERE site=? ORDER BY lastAt DESC LIMIT 10",
  );
  // SQLite selects the other fields from the row supplying the single MAX.
  // Snapshot names are never re-resolved from the current profile.
  const rankings = {
    all: db.query<Score, []>(
      "SELECT id AS key,stampName AS name,stamps AS score FROM people WHERE stamps>0 ORDER BY stamps DESC,id LIMIT 50",
    ),
    team: db.query<Score, []>(
      "SELECT id AS key,teamName AS name,teams AS score FROM people WHERE teams>0 ORDER BY teams DESC,id LIMIT 50",
    ),
    week: db.query<Score, [number]>(
      "SELECT owner AS key,name,score FROM (SELECT owner,name,MAX(at),COUNT(*) AS score FROM stamps WHERE at>? GROUP BY owner) ORDER BY score DESC,owner LIMIT 50",
    ),
    places: db.query<Score, []>(
      "SELECT site AS key,'' AS name,total AS score FROM destinations ORDER BY total DESC,site LIMIT 50",
    ),
    today: db.query<Score, [number]>(
      "SELECT site AS key,'' AS name,COUNT(*) AS score FROM visits WHERE seen>? GROUP BY site ORDER BY score DESC,site LIMIT 50",
    ),
  };
  const boards = new Map<BoardKey, { at: number; rows: Score[] }>();
  const stats = new Map<string, { at: number; data: Omit<SiteReport, "here"> }>();
  const stamp = db.transaction((players: Person[], site: string, now: number, group?: string) => {
    if (!sites?.name(site)) throw Error("Unknown site");
    return players.map(({ id, name }) => {
      visit.run(site, id, now);
      const first = record.run(site, id, now, name, now).changes;
      const paired = group ? team.run(now, name, group, now, site, id).changes : 0;
      if (first) total.run(site);
      if (first || paired)
        addScore.run(first, paired, first ? name : null, paired ? name : null, id);
      stats.delete(site);
      return { mark: unpack(entry.get(id, site)!), first: first === 1 };
    });
  });
  return {
    sites,
    // The game service has already authenticated this private reference.
    // Its namespace is disjoint from every 48-character guest cookie.
    member(owner: string) {
      const hash = digest("member:" + owner);
      const existing = find.get(hash);
      if (existing) return existing;
      for (let i = 0; i < 4; i++) {
        const id = randomBytes(5).toString("hex").toUpperCase();
        const name = nicknames[parseInt(id[0]!, 16) % nicknames.length] + id.slice(-4);
        if (add.run(id, hash, name).changes) return { id, name };
      }
      throw Error("Profile unavailable");
    },
    session(cookie: string | undefined) {
      const existing = cookie?.length === 48 ? find.get(digest(cookie)) : null;
      if (existing) return { me: existing };
      for (let i = 0; i < 4; i++) {
        const key = randomBytes(24).toString("hex");
        const id = randomBytes(5).toString("hex").toUpperCase();
        const name = nicknames[parseInt(id[0]!, 16) % nicknames.length] + id.slice(-4);
        if (add.run(id, digest(key), name).changes) return { me: { id, name }, key };
      }
      throw Error("Profile unavailable");
    },
    identify(cookie: string | undefined) {
      return cookie?.length === 48 ? find.get(digest(cookie)) : null;
    },
    rename(id: string, name: string) {
      rename.run(name, id);
    },
    marks(id: string) {
      return mine.all(id).map(unpack);
    },
    stamp,
    visit(id: string, site: string, now: number) {
      if (visit.run(site, id, now).changes) stats.delete(site);
    },
    prune(now: number) {
      gc.run(now - day);
    },
    report(site: string, now: number) {
      const cached = stats.get(site);
      if (cached && now - cached.at < 15000) return cached.data;
      const data = {
        site,
        total: count.get(site)?.n ?? 0,
        recent: recent.get(site, now - day)!.n,
        latest: latest.all(site).map((r) => ({ name: r.name, at: r.at, together: !!r.team })),
      };
      stats.set(site, { data, at: now });
      return data;
    },
    board(k: BoardKey, now: number, slow = false) {
      const cached = boards.get(k);
      if (cached && now - cached.at < (slow ? 120000 : 30000)) return cached.rows;
      const rows =
        k === "week"
          ? rankings.week.all(now - 7 * day)
          : k === "today"
            ? rankings.today.all(now - day)
            : rankings[k].all();
      if (k === "today" || k === "places")
        for (const r of rows) r.name = sites?.name(r.key) ?? "旧景点";
      boards.set(k, { at: now, rows });
      return rows;
    },
    close() {
      db.close();
    },
  };
}
export type SocialStore = ReturnType<typeof socialStore>;
