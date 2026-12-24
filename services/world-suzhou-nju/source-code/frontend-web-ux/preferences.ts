export type Suit = "egret" | "lanyu";
type View = "first" | "third";

export function actorChoice() {
  const query = new URLSearchParams(location.search).get("view");
  const view: View =
    query === "first" || query === "third"
      ? query
      : storage<View>("view", "third", (v) => v === "first" || v === "third");
  const suit = storage<Suit>("suit", "egret", (v) => v === "lanyu" || v === "egret");
  return { view, suit };
}

export function storage<T>(key: string, fallback: T, valid: (value: any) => boolean): T {
  try {
    const v = JSON.parse(localStorage.getItem("nju-suzhou:" + key) ?? "null");
    if (valid(v)) return v;
  } catch {}
  return fallback;
}
export function persist(key: string, value: unknown) {
  try {
    localStorage.setItem("nju-suzhou:" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
