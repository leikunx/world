// The three original rigs share a pose API. Only Changfeng has separately
// painted panels. An older explicit character choice always takes priority.
export const riders = {
  changfeng: "长风机甲",
  egret: "白鹭机甲",
  lanyu: "蓝羽",
} as const;
export type Rider = keyof typeof riders;
export const finishes = [
  { name: "霜刃", colors: "#f4f6fc, #202940, #e52c3f" },
  { name: "曜金", colors: "#303447, #ffcd76, #ff6c25" },
  { name: "潮汐", colors: "#2466ac, #d1ffff, #4ff6e1" },
] as const;
export function wardrobe(actor: unknown, finish: unknown) {
  const suit: Rider = actor === "egret" || actor === "lanyu" ? actor : "changfeng";
  const skin =
    typeof finish === "number" &&
    Number.isInteger(finish) &&
    finish >= 0 &&
    finish < finishes.length
      ? finish
      : 0;
  return { suit, skin };
}
