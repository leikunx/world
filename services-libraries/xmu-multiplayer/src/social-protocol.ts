// Same-origin messages. Public IDs are never used as credentials.
export const maxVisible = 10;
// Public text has its own population threshold. It never changes actor slots.
export const worldChatThreshold = 100;
export const chatLimit = 120;
export const chatInterval = 1200;
export type ChatState = "ready" | "open";
export const historyLimit = 40;
export const waveInterval = 10000;
export type ReceiptState = "delivered" | "viewed";
export type ChatLine = {
  type: "chat";
  world?: boolean;
  from: Person;
  text: string;
  at: number;
  sent?: number;
  /** Only the sender aggregates acknowledgements, with no reader identities. */
  id?: string;
  delivered?: number;
  viewed?: number;
  /** A private line always names the other participant, even on the sender's copy. */
  direct?: { peer: Person; wave?: boolean };
};
export const pageSize = 12;
export const livePath = "/api/campus/";
export const publicId = /^[0-9A-F]{10}$/;
export type Person = { id: string; name: string };
export const waterCentre = "watersports";
export type Paddle = "kayak" | "sup";
export const isPaddle = (value: unknown): value is Paddle => value === "kayak" || value === "sup";
export type Travel = "foot" | "flight" | "bike" | "car" | "boat" | "chute";
export type Motion = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  mode: Travel;
  paddle?: Paddle;
  avatar: "lanyu" | "changfeng";
  /** Optional Siming character. The legacy avatar and skin remain renderable. */
  character?: string;
  skin: number;
  electric: boolean;
  /** One-based Siming garage index. Legacy clients display the original coupe. */
  edition?: number;
};
export type Peer = Person & Motion;
export type Mark = { site: string; at: number; together: boolean };
export type SiteReport = {
  site: string;
  total: number;
  recent: number;
  here: number;
  latest: { name: string; at: number; together: boolean }[];
};
export const boardNames = {
  all: "校园探索",
  week: "七日探索",
  team: "结伴足迹",
  places: "热门地点",
  today: "24 小时人气",
} as const;
export type BoardKey = keyof typeof boardNames;
export type Score = { key: string; name: string; score: number };
export type Selected = { pins: string[]; hidden: string[]; inviter?: string };
export type Invitation = {
  token: string;
  host: Person;
  site: string;
  by: number;
  people: Person[];
};
export type SceneShot = { token: string; site: string; people: Peer[]; at: number };
export type Up =
  | { type: "foreground"; view: number }
  | { type: "move"; pose: Motion }
  | {
      type: "choose";
      list: Selected;
      pause?: boolean;
      chat?: ChatState;
      direct?: boolean;
      world?: boolean;
    }
  | { type: "chat"; text: string; to: string[]; world?: boolean }
  | { type: "whisper"; text: string; to: string; wave?: boolean }
  | { type: "receipt"; ids: string[]; state: ReceiptState }
  | { type: "list"; q: string; offset: number }
  | { type: "rename"; name: string }
  | { type: "stamp" | "visit" | "info" | "invite"; site: string }
  | { type: "join" | "decline" | "cancel" | "shoot"; token: string }
  | { type: "rank"; board: BoardKey };
// Movement-only packets address slots in the last full, ordered snapshot.
// WebSocket delivery is ordered and reconnects always begin with a snapshot.
export type Step = [slot: number, x: number, y: number, z: number, yaw: number, speed: number];
export type Down =
  | { type: "foreground"; view: number }
  | ChatLine
  | { type: "audience"; ids: string[]; direct?: string[]; world?: boolean }
  | { type: "receipt"; id: string; state: ReceiptState }
  | { type: "chatError"; text: string }
  | {
      type: "hello";
      privateChat?: boolean;
      me: Person;
      count: number;
      hz: number;
      now: number;
      marks: Mark[];
    }
  | { type: "total"; count: number; hz: number }
  | { type: "peers"; actors: Peer[] }
  | { type: "steps"; updates: Step[] }
  | { type: "players"; q: string; offset: number; people: Person[]; total: number }
  | { type: "name"; me: Person }
  | { type: "note"; text: string }
  | { type: "mark"; mark: Mark; first: boolean }
  | { type: "stats"; report: SiteReport }
  | { type: "ranking"; board: BoardKey; rows: Score[] }
  | { type: "offer"; invite: Invitation }
  | { type: "end"; token: string; text: string }
  | { type: "timer"; shot: SceneShot }
  | { type: "picture"; shot: SceneShot; mark: Mark };
export function cleanChat(value: unknown) {
  if (typeof value !== "string" || value.length > chatLimit * 2) return;
  const text = value
    .normalize("NFC")
    .replace(/[\p{Cc}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
  if (/[\p{L}\p{N}\p{P}\p{S}]/u.test(text) && Array.from(text).length <= chatLimit) return text;
}
export function cleanName(value: unknown) {
  if (typeof value !== "string") return;
  const name = value.normalize("NFC").trim().replace(/ +/g, " ");
  if (/^[\p{L}\p{N}·_ -]{1,14}$/u.test(name) && /[\p{L}\p{N}]/u.test(name)) return name;
}
export function tag(p: Person): Person {
  return { id: p.id, name: p.name };
}
export function validMotion(o: Motion, allowCharacter?: (id: string, skin: number) => boolean) {
  return (
    o &&
    Number.isFinite(o.x) &&
    Number.isFinite(o.z) &&
    Number.isFinite(o.y) &&
    Math.abs(o.x) <= 2400 &&
    Math.abs(o.z) <= 1300 &&
    o.y >= -100 &&
    o.y <= 700 &&
    Number.isFinite(o.yaw) &&
    Math.abs(o.yaw) <= 1e6 &&
    Number.isFinite(o.speed) &&
    Math.abs(o.speed) <= 200 &&
    ["foot", "flight", "bike", "car", "boat", "chute"].includes(o.mode) &&
    (o.paddle === undefined || (o.mode === "boat" && isPaddle(o.paddle))) &&
    (o.avatar === "lanyu" || o.avatar === "changfeng") &&
    Number.isInteger(o.skin) &&
    o.skin >= 0 &&
    o.skin < 4 &&
    (allowCharacter === undefined ||
      o.character === undefined ||
      (o.avatar === "lanyu" &&
        o.skin < 3 &&
        typeof o.character === "string" &&
        allowCharacter(o.character, o.skin))) &&
    typeof o.electric === "boolean" &&
    (o.edition === undefined ||
      (o.mode === "car" &&
        !o.electric &&
        Number.isInteger(o.edition) &&
        o.edition >= 1 &&
        o.edition <= 24))
  );
}
// Explicitly select fields before forwarding. Unknown client keys are never relayed.
export function motion({
  x,
  y,
  z,
  yaw,
  speed,
  mode,
  paddle,
  avatar,
  character,
  skin,
  electric,
  edition,
}: Motion): Motion {
  const pose: Motion = { x, y, z, yaw, speed, mode, avatar, skin, electric };
  if (character !== undefined) pose.character = character;
  if (edition !== undefined) pose.edition = edition;
  if (paddle !== undefined) pose.paddle = paddle;
  return pose;
}
export function validList(list: Selected) {
  const ids = (v: string[], limit: number) =>
    Array.isArray(v) &&
    v.length <= limit &&
    v.every((id) => typeof id === "string" && publicId.test(id));
  return (
    !!list &&
    ids(list.pins, maxVisible) &&
    ids(list.hidden, 100) &&
    (list.inviter === undefined || ids([list.inviter], 1))
  );
}
export type SiteRow = [
  string,
  string,
  string,
  number,
  number,
  number,
  number,
  number,
  number[],
  number[],
];
