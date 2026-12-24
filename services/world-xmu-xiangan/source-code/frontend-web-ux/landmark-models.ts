export const detailedModels = {
  Kunluan: ["Kunluan-detail.glb"],
  lin: ["lin-facade.glb"],
  pool: ["pool-facade.glb"],
  aiqiu: ["aiqiu-facade.glb"],
  jingfeng: ["jingfeng-detail.glb"],
  observatory: ["observatory-detail.glb"],
  stadium: ["stadium-detail.glb", "stadium-v2.glb"],
  siyuan: ["siyuan-detail.glb", "siyuan-v2.glb"],
} as const;
export const stageModels = ["music-petal.glb", "petal-v2.glb"] as const;
export const surveyModels = ["Dewang-v4-white.glb", "Kunluan-white.glb"] as const;
export const packedModels = [
  "campus.glb",
  "egret.glb",
  "lanyu.glb",
  "jiageng.glb",
  ...Object.values(detailedModels).flat(),
  ...stageModels,
  ...surveyModels,
] as const;
export type ModelFile = (typeof packedModels)[number] | "bench.glb";
