import { unlocked, type Character, type Styles } from "../../../../backend-service/characters";
import type { SaveData } from "../../../../backend-service/save";
export { characters } from "../../../../backend-service/characters";

export const defaultCharacter: Character = "lanyu";
type Selection = Pick<SaveData, "character" | "outfit" | "experiences">;
export function characterForSave(state?: Selection | null): Character {
  const id = state?.character ?? defaultCharacter;
  // Old versions auto-equipped Changfeng on a fresh visit. An active
  // character alone isn't evidence that either flight was watched.
  return unlocked(id, state?.experiences) ? id : defaultCharacter;
}
export const egret = 3;
export const defaultOutfit = 0;
export function outfitForSave(state?: Selection | null) {
  // Missing outfit on a v1 save meant the Egret suit. Fresh arrivals
  // see the new pilot. Keep previously chosen paint numbers unchanged.
  return state ? (state.outfit ?? egret) : defaultOutfit;
}
export function wearsArmor(outfit: number = egret) {
  return outfit === egret;
}

export const outfits = ["海盐橙", "极光蓝", "落日红", "白鹭机甲"] as const;
export const mechSkins = ["霜刃", "曜金", "潮汐"] as const;
const names = {
  lanyu: outfits,
  changfeng: [...mechSkins, "木棉红"],
  qingxian: ["柑风", "青岚", "晚霞"],
  ironman: ["黑衫", "红金战甲"],
  linling: ["霜翎", "夜刃", "丹鹤"],
  lingchuan: ["松岚", "泊月", "枫影"],
  tingxue: ["霜绡", "春水", "暮雪"],
  yanfei: ["晚绯", "桃暮", "墨瓣"],
  qitang: ["绮棠", "丹心", "烟绯"],
  chenzhou: ["银羽", "寒潮", "玄烬"],
  yelan: ["月鸢", "流霜", "绛夜"],
  linyu: ["薄荷", "海潮", "橘浪"],
  zhiqing: ["海盐", "岛晴", "芋霞"],
} as const satisfies Record<Character, readonly string[]>;
export function skinNames(character: Character): readonly string[] {
  return names[character];
}
export type Wardrobe = {
  character: Character;
  outfit: number;
  mechSkin: number;
  rewardFinish?: number;
  styles?: Styles;
};
export function skinIndex(look: Wardrobe) {
  if (look.character === "changfeng") return look.rewardFinish || look.mechSkin;
  if (look.character === "lanyu") return look.outfit;
  return look.styles?.[look.character] ?? 0;
}
export function skinName(look: Wardrobe) {
  return skinNames(look.character)[skinIndex(look)]!;
}
export function setSkin(look: Wardrobe, index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= skinNames(look.character).length) return;
  if (look.character === "changfeng") {
    look.rewardFinish = index === 3 ? 3 : 0;
    if (index !== 3) look.mechSkin = index;
  } else if (look.character === "lanyu") look.outfit = index;
  else look.styles = { ...look.styles, [look.character]: index };
}
export function previewLook(player: Wardrobe, character = player.character): Wardrobe {
  return {
    character,
    outfit: player.outfit,
    mechSkin: player.mechSkin,
    rewardFinish: player.rewardFinish ?? 0,
    styles: { ...player.styles },
  };
}
