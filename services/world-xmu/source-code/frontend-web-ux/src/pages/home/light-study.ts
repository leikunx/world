import * as T from "three";

export const sunVector = new T.Vector3(14, 43, 49).normalize();
export const studyLight = {
  keyDirection: { value: sunVector },
  nightWeight: { value: 0 },
  amberWeight: { value: 0 },
  cloudWeight: { value: 0 },
};

export function setLight(scene: T.Scene, sun: T.DirectionalLight, mode: number) {
  const night = mode === 2,
    amber = mode === 1,
    cloudy = mode === 3;
  studyLight.nightWeight.value = night ? 1 : 0;
  studyLight.amberWeight.value = amber ? 1 : 0;
  studyLight.cloudWeight.value = cloudy ? 1 : 0;
  // About 244° clockwise from north and 3.3° above the horizon.
  sunVector.set(amber ? -0.8988 : 14, amber ? 0.058 : 43, amber ? 0.4384 : 49).normalize();
  sun.color.set(night ? 0x8eabf4 : amber ? 0xffac67 : cloudy ? 0xe4e9f3 : 0xffebcd);
  sun.intensity = night ? 0.42 : amber ? 2.39 : cloudy ? 0.78 : 3.46;
  for (const child of scene.children) {
    if (child instanceof T.HemisphereLight) {
      child.color.set(night ? 0x7996cc : amber ? 0xe5c2c0 : 0xd7e7ff);
      child.groundColor.set(night ? 0x948677 : 0xc2b3a9);
      child.intensity = night ? 0.48 : cloudy ? 2.57 : amber ? 0.987 : 1.29;
    }
  }
  if (scene.fog)
    scene.fog.color.set(night ? 0x233352 : amber ? 0xe3a591 : cloudy ? 0xd4dbde : 0xb0cfe4);
}
