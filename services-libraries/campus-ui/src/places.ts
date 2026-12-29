export type Point = { x: number; z: number };
export type PlaceEntry = Point & {
  key: string;
  name: string;
  category: string;
  w: number;
  d: number;
  angle?: number;
  landing?: Point;
  aliases?: string;
};

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);

// The caller supplies both lists in display order. Keep the original objects so a
// selected destination and its checked landing retain their site-specific framing.
export function placeDirectory<T extends PlaceEntry>(
  places: readonly T[],
  landmarks: T[],
  inside: (x: number, z: number) => boolean,
) {
  function findPlace(raw: string | null) {
    if (!raw) return;
    const term = raw.trim().toLowerCase();
    return (
      places.find(
        (p) => p.key === term || p.name === term || p.aliases?.split(" ").includes(term),
      ) ?? places.find((p) => term && p.name.startsWith(term))
    );
  }
  function searchPlaces(input: string, category = "") {
    const needle = input.trim().toLowerCase().replace(/\s+/g, "");
    return places.filter(
      (p) =>
        (!category || p.category === category) &&
        (p.name + " " + p.key + " " + (p.aliases ?? ""))
          .toLowerCase()
          .replace(/\s+/g, "")
          .includes(needle),
    );
  }
  function nearest(at: Point, list: T[] = landmarks, exclude?: readonly string[]) {
    let best = list.length,
      dist = Infinity;
    for (let i = 0; i < list.length; i++) {
      const p = list[i]!;
      if (exclude?.includes(p.key)) continue;
      if (best === list.length) best = i;
      const point = p.landing ?? p;
      // Neither axis can exceed the full distance. Equal distances keep the earlier entry.
      if (Math.abs(point.x - at.x) >= dist || Math.abs(point.z - at.z) >= dist) continue;
      const d = distance(point, at);
      if (d < dist) {
        dist = d;
        best = i;
      }
    }
    return { place: list[best], dist };
  }

  function approach(p: T, valid: (x: number, z: number) => boolean) {
    const a = p.angle ?? 0;
    const door = p.landing ?? {
      x: p.x + Math.sin(a) * (p.d / 2 + 8),
      z: p.z + Math.cos(a) * (p.d / 2 + 8),
    };
    const good = (u: Point) => inside(u.x, u.z) && valid(u.x, u.z);
    if (good(door)) return door;
    // Check the other faces before looking further away. Never put a visitor on a roof.
    for (const k of [1, -1, 2]) {
      const angle = a + (k * Math.PI) / 2,
        d = (Math.abs(k) === 1 ? p.w : p.d) / 2 + 7;
      const point = { x: p.x + Math.sin(angle) * d, z: p.z + Math.cos(angle) * d };
      if (good(point)) return point;
    }
    for (let r = 3; r <= 90; r += 3)
      for (let j = 0; j < 16; j++) {
        const t = (j * Math.PI) / 8,
          point = { x: door.x + Math.sin(t) * r, z: door.z + Math.cos(t) * r };
        if (good(point)) return point;
      }
  }

  return { findPlace, searchPlaces, nearest, approach };
}

export function route(url: URL) {
  const query = url.searchParams;
  const mode = query.get("mode")?.toLowerCase();
  const map = url.pathname === "/campus" || /^\/sky[-_]view\/?$/.test(url.pathname);
  const color =
    mode === "sandbox" ||
    mode === "sandsandbox" ||
    (url.pathname === "/campus" && mode !== "whitebox");
  return {
    map,
    color,
    view: query.get("view"),
    place: query.get("place") ?? query.get("site") ?? query.get("building"),
  };
}
