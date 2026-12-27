import * as T from "three";

export const sunVector = new T.Vector3(14, 43, 49).normalize();
export const studyLight = {
  keyDirection: { value: sunVector },
  nightWeight: { value: 0 },
  afterglowWeight: { value: 0 },
  amberWeight: { value: 0 },
  cloudWeight: { value: 0 },
};

export function setLight(scene: T.Scene, sun: T.DirectionalLight, mode: number) {
  const night = mode === 2,
    amber = mode === 1,
    late = mode === 4,
    cloudy = mode === 3;
  studyLight.nightWeight.value = night ? 1 : late ? 0.72 : 0;
  studyLight.afterglowWeight.value = late ? 1 : 0;
  studyLight.amberWeight.value = amber ? 1 : 0;
  studyLight.cloudWeight.value = cloudy ? 1 : 0;
  // About 244° clockwise from north and 3.3° above the horizon.
  // After sunset only the illuminated cloud deck and sky cast light.
  // Keep the key above the horizon for shadows and a dark western sea.
  if (late) sunVector.set(-0.91, 0.166, 0.38).normalize();
  else sunVector.set(amber ? -0.8988 : 14, amber ? 0.058 : 43, amber ? 0.4384 : 49).normalize();
  sun.color.set(
    late ? 0xfca97b : night ? 0x8eabf4 : amber ? 0xffac67 : cloudy ? 0xe4e9f3 : 0xffebcd,
  );
  sun.intensity = late ? 0.155 : night ? 0.42 : amber ? 2.39 : cloudy ? 0.78 : 3.46;
  for (const child of scene.children) {
    if (child instanceof T.HemisphereLight) {
      child.color.set(late ? 0x90aec7 : night ? 0x7996cc : amber ? 0xffe3dc : 0xd7e7ff);
      child.groundColor.set(late ? 0x887563 : night ? 0x948677 : amber ? 0xc6bdc3 : 0xc2b3a9);
      child.intensity = late ? 0.53 : night ? 0.48 : cloudy ? 2.57 : amber ? 1.35 : 1.29;
    }
  }
  if (scene.fog)
    scene.fog.color.set(
      late ? 0x617388 : night ? 0x233352 : amber ? 0xe3a591 : cloudy ? 0xd4dbde : 0xb0cfe4,
    );
}
