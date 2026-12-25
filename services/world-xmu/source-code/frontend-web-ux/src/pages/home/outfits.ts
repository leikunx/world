import type { Character } from "../../../../backend-service/save";

// Saves made before character selection always used Lanyu, even when
// the player had never changed the outfit. Only a fresh game starts as Changfeng.
export const defaultCharacter: Character = "changfeng";
export function characterForSave(state?: { character?: Character } | null): Character {
  return state ? (state.character ?? "lanyu") : defaultCharacter;
}

export const characters = { lanyu: "蓝羽", changfeng: "长风机甲" } as const;
export const mechSkins = ["霜刃", "曜金", "潮汐"] as const;

// Save v1 represents the default by absence. Keep the old explicit numbers,
// including zero, stable so other browsers can still import older records.
export const outfits = ["海盐橙", "极光蓝", "落日红", "白鹭机甲"] as const;
export const egret = 3;

export function wearsArmor(outfit: number = egret) {
  return outfit === egret;
}

export function skinName(player: Wardrobe) {
  if (player.character === "changfeng" && player.rewardFinish) return "木棉红";
  return player.character === "changfeng" ? mechSkins[player.mechSkin]! : outfits[player.outfit]!;
}

export function otherCharacter(current: Character): Character {
  return current === "lanyu" ? "changfeng" : "lanyu";
}

export type Wardrobe = {
  character: Character;
  outfit: number;
  mechSkin: number;
  rewardFinish?: number;
};

export function cycleSkin(player: Wardrobe) {
  if (player.character === "changfeng" && player.rewardFinish) {
    player.rewardFinish = 0;
    return;
  }
  if (player.character === "changfeng") player.mechSkin = (player.mechSkin + 1) % mechSkins.length;
  else player.outfit = (player.outfit + 1) % outfits.length;
}

// Match each wardrobe's primary paint, undersuit and accent in the menu.
export function swatch(player: Wardrobe) {
  if (player.character === "changfeng" && player.rewardFinish) return "#aa2326, #ffc28b, #7deadc";
  return player.character === "changfeng"
    ? ["#f4f6fc, #202940, #e52c3f", "#303447, #ffcd76, #ff6c25", "#2466ac, #d1ffff, #4ff6e1"][
        player.mechSkin
      ]!
    : [
        "#ff8a30, #264460, #fff1d7",
        "#33cddb, #273044, #93f2f5",
        "#e93d27, #532a37, #ffad3b",
        "#e5f4fc, #2672ab, #ff9a32",
      ][player.outfit]!;
}
