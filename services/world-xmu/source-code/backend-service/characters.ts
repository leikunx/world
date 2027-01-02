// Stable IDs are used in saves, multiplayer messages and model filenames.
export const characters = {
  lanyu: "蓝羽",
  qingxian: "晴弦",
  changfeng: "长风机甲",
  linling: "凛翎",
  lingchuan: "谢凌川",
  tingxue: "沈听雪",
  yanfei: "晏绯",
  qitang: "苏绮棠",
  chenzhou: "陆沉舟",
  yelan: "祁夜岚",
  linyu: "林屿",
  zhiqing: "夏知晴",
  ironman: "钢铁侠",
} as const;
export type Character = keyof typeof characters;
export function isCharacter(value: unknown): value is Character {
  return typeof value === "string" && Object.hasOwn(characters, value);
}

// The two mechanical rigs need their original geometry and animation tracks.
export function hasLightRig(id: string) {
  return isCharacter(id) && id !== "changfeng" && id !== "ironman";
}

export const required = {
  jet: [],
  mech: ["lake", "field"],
  sword: ["sword"],
  fox: ["fox0", "fox1", "fox2", "fox3", "fox4"],
  night: ["night"],
  sea: ["swan", "kite"],
} as const;
export type Series = keyof typeof required;
export type Experience = (typeof required)[Series][number];
export const seriesOf = {
  lanyu: "jet",
  qingxian: "jet",
  changfeng: "mech",
  linling: "mech",
  lingchuan: "sword",
  tingxue: "sword",
  yanfei: "fox",
  qitang: "fox",
  chenzhou: "night",
  yelan: "night",
  linyu: "sea",
  zhiqing: "sea",
  ironman: "mech",
} as const satisfies Record<Character, Series>;

export const isMech = (id: Character) => seriesOf[id] === "mech";
export type Styles = Partial<Record<Character, number>>;
export function unlocked(character: Character, completed: readonly Experience[] = []) {
  return required[seriesOf[character]].every((step) => completed.includes(step));
}

const experiences = new Set<Experience>(Object.values(required).flat());
export function validProgress(completed: unknown) {
  return (
    Array.isArray(completed) &&
    completed.length <= experiences.size &&
    completed.every((step) => experiences.has(step)) &&
    new Set(completed).size === completed.length
  );
}
export function validStyles(styles: unknown) {
  return (
    !!styles &&
    typeof styles === "object" &&
    !Array.isArray(styles) &&
    Object.entries(styles).every(
      ([id, value]) =>
        isCharacter(id) &&
        id !== "lanyu" &&
        id !== "changfeng" &&
        (id === "ironman" ? [0, 1] : [0, 1, 2]).includes(value),
    )
  );
}
