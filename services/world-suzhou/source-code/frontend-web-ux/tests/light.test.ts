import { expect, test } from "bun:test";
import * as T from "three";
import { daylight } from "../src/light";

test("a forced refocus uses the local terrain height even within the four metre budget", () => {
  const shadowMap = { needsUpdate: false };
  const light = daylight(new T.Scene(), { shadowMap } as T.WebGLRenderer, true);
  try {
    const { shadow } = light.sun;
    expect(shadow.mapSize.toArray()).toEqual([1024, 1024]);
    expect(shadow.camera.left).toBe(-21);
    const eye = new T.Vector3(3, 2, -3);
    light.update(eye, false, -1.6);
    expect(light.sun.target.position.toArray()).toEqual([4, -2, -2]);
    shadowMap.needsUpdate = false;
    eye.x += 4;
    light.update(eye, false, 3.6);
    expect(light.sky.position.toArray()).toEqual(eye.toArray());
    expect(shadowMap.needsUpdate).toBe(false);
    expect(light.sun.target.position.y).toBe(-2);
    light.update(eye, true, 3.6);
    expect(shadowMap.needsUpdate).toBe(true);
    expect(light.sun.target.position.toArray()).toEqual([8, 4, -2]);
    shadowMap.needsUpdate = false;
    eye.z += 4.01;
    light.update(eye);
    expect(shadowMap.needsUpdate).toBe(true);
    expect(light.sun.target.position.toArray()).toEqual([8, 0, 2]);
  } finally {
    light.sky.geometry.dispose();
    light.sky.material.dispose();
    light.material.dispose();
    light.noise.dispose();
    light.ground.texture.dispose();
    light.sun.dispose();
  }
});
