import type * as T from "three";
import type { Character } from "../../../../backend-service/characters";
import { skinIndex, type Wardrobe } from "./outfits";

// sRGB dyes for the three clothing channels authored in Blender.
export const dyes = {
  lanyu: [
    ["#db7d35", "#e6e9e8", "#285889"],
    ["#349fac", "#d6e9e7", "#315a8c"],
    ["#b94039", "#eacbb8", "#475b7a"],
  ],
  qingxian: [
    ["#d77c3f", "#eee2cc", "#588ba9"],
    ["#598ca8", "#e6e7db", "#dda45f"],
    ["#825578", "#e8b7a6", "#f2bf83"],
  ],
  ironman: [
    ["#202126", "#333336", "#8eecee"],
    ["#880e20", "#d7a565", "#dcfbff"],
  ],
  linling: [
    ["#d5dee7", "#405979", "#91c6de"],
    ["#3a3e57", "#777093", "#bfb0d6"],
    ["#a74c49", "#e8d6b9", "#bb9b62"],
  ],
  lingchuan: [
    ["#dce6e3", "#76aaa5", "#b4b58f"],
    ["#627f9d", "#c3d4db", "#b4bdc8"],
    ["#944d43", "#bc9273", "#e0c290"],
  ],
  tingxue: [
    ["#d2e1ec", "#739dbb", "#b8cbd8"],
    ["#aac8b9", "#467b76", "#e1cca7"],
    ["#8c83ab", "#d7c8de", "#b6bacd"],
  ],
  yanfei: [
    ["#772f38", "#a04d48", "#c69d61"],
    ["#b97569", "#704b64", "#e0b38a"],
    ["#494653", "#844456", "#bc9d79"],
  ],
  qitang: [
    ["#bf6e60", "#9a3d43", "#dfb778"],
    ["#ae4247", "#e9af90", "#e8c17a"],
    ["#81708d", "#c589a1", "#d4bac3"],
  ],
  chenzhou: [
    ["#242630", "#414652", "#acb4bd"],
    ["#3d5264", "#647d87", "#b4ced1"],
    ["#443743", "#79576d", "#c6a5a7"],
  ],
  yelan: [
    ["#302839", "#574265", "#b8bccf"],
    ["#637692", "#3f556a", "#c8d9de"],
    ["#622f45", "#9c5f78", "#d7b6bb"],
  ],
  linyu: [
    ["#81bdae", "#365d70", "#e7d7b2"],
    ["#4c8caa", "#56676d", "#d1e4cf"],
    ["#ce824f", "#5c7b78", "#e3d2aa"],
  ],
  zhiqing: [
    ["#ede3cf", "#6a9fae", "#e3b98d"],
    ["#a3c7b6", "#d8b096", "#e4d6ad"],
    ["#b19bbd", "#797391", "#f0d8c3"],
  ],
} as const satisfies Record<
  Exclude<Character, "changfeng">,
  readonly (readonly [string, string, string])[]
>;

export function avatarColor(id: Character, index: number, materialName: string) {
  if (id === "changfeng" || id === "ironman") return;
  const slot =
    materialName === "Main"
      ? 0
      : materialName === "Accent"
        ? 1
        : materialName === "Trim"
          ? 2
          : undefined;
  if (slot !== undefined) return dyes[id][index]?.[slot];
}

export function paintAvatar(root: T.Object3D, look: Wardrobe) {
  const index = skinIndex(look);
  root.traverse((node) => {
    const mesh = node as T.Mesh<
      T.BufferGeometry,
      T.MeshStandardMaterial | T.MeshStandardMaterial[]
    >;
    if (!mesh.isMesh) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const color = avatarColor(look.character, index, material.name);
      if (color) material.color.set(color);
    }
  });
}
