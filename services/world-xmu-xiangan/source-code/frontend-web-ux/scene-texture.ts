declare const XA_ASSETS: Record<string, string[]>;
export const sceneAssets = () => XA_ASSETS;
export const sceneTexture = (name: string) => sceneAssets()[name][0];
