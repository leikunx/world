import { expect, test } from "bun:test";
import * as T from "three";
import { daylight, sunVector } from "../src/light";

test("the river sky tracks the eye while the ground shadow moves only past five metres", () => {
  const shadowMap = { enabled: false, autoUpdate: true, needsUpdate: false, type: 0 };
  const light = daylight(new T.Scene(), { shadowMap } as T.WebGLRenderer, false);
  try {
    expect(shadowMap.enabled).toBe(true);
    expect(shadowMap.type).toBe(T.PCFShadowMap);
    expect(shadowMap.autoUpdate).toBe(false);
    const { shadow } = light.sun;
    expect(shadow.mapSize.toArray()).toEqual([2048, 2048]);
    expect(shadow.camera.right).toBe(43);
    const eye = new T.Vector3(-3.2, 9, 3.5);
    light.update(eye);
    expect(shadowMap.needsUpdate).toBe(true);
    expect(light.sun.target.position.toArray()).toEqual([-4, 0, 4]);
    shadowMap.needsUpdate = false;
    eye.y += 5;
    light.update(eye);
    expect(light.sky.position.toArray()).toEqual(eye.toArray());
    expect(shadowMap.needsUpdate).toBe(false);
    eye.y += 0.001;
    light.update(eye);
    expect(shadowMap.needsUpdate).toBe(true);
    const expected = new T.Vector3(-4, 0, 4).addScaledVector(sunVector, 77);
    expect(light.sun.position.toArray()).toEqual(expected.toArray());
  } finally {
    light.sky.geometry.dispose();
    light.sky.material.dispose();
    light.material.dispose();
    light.noise.dispose();
    light.ground.texture.dispose();
    light.sun.dispose();
  }
});
