import { test, expect } from "bun:test";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeCampus } from "../terrain";
import { musicStage } from "../music-stage";
import { dewangSquare } from "../dewang-square";
import { surface } from "../ground";
test("merged lakeside has walkable paving and a stage below the canopy", async () => {
  const data = await Bun.file(new URL("../../../models/campus.glb", import.meta.url)).arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(data, "");
  gradeCampus(scene);
  dewangSquare(scene);
  musicStage(scene);
  expect(scene.getObjectByName("Square")).toBeUndefined();
  for (const name of ["DewangPaving","DewangPalms","MusicArches","MusicFloor"])
    expect(scene.getObjectByName(name)).toBeDefined();
  const floor = surface(scene);
  expect(floor(151,-173)).toBeCloseTo(15.99,1);
  for (let z=-30; z<=-18; z++) {
    const y = floor(-78,z);
    expect(y).toBeGreaterThan(15);
    expect(y).toBeLessThan(16);
  }
},20000);
