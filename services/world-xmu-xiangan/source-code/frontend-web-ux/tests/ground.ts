import {college} from "../college";
import {musicStage} from "../music-stage";
import {landCover} from "../land-cover";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeCampus } from "../terrain";
import { extendCampus } from "../extension";
import { library } from "../library-v4";
import { entrance } from "../entrance";
import { lakeside, eastBank } from "../lakeside";
import { linJican } from "../lin-jican";
import { stadium } from "../stadium";
import { courts } from "../courts";
import { fixture } from "../obstacles";
import { surface } from "../play";
// Construct the collision model with the same order and data as WebGL.
export async function gameGround() {
  const glb = await Bun.file(new URL("../../../models/campus.glb", import.meta.url)).arrayBuffer();
  const { scene: model } = await new GLTFLoader().parseAsync(glb, "");
  linJican(model);
  eastBank(model);
  gradeCampus(model);
  stadium(model);
  courts(model);
  lakeside(model);
  musicStage(model);
  extendCampus(model, () => new T.MeshStandardMaterial());
  const scene = new T.Scene();
  await library(
    model,
    scene,
    await Bun.file(new URL("../../../models/Dewang-v4-white.glb", import.meta.url)).arrayBuffer(),
    await Bun.file(new URL("../../../models/Kunluan-white.glb", import.meta.url)).arrayBuffer(),
  );
  college(model,"Zhou");
  landCover(model);
  entrance(scene, model, null);
  model.traverse((m: T.Mesh) => {
    if (
      m.isMesh &&
      (["679751", "407b63", "91b55b", "347361"].includes(m.material.name) ||
      (m.material.name === "73583e" && m.name.startsWith("Roads")))
    )
      m.userData.visualProxy = true;
  });
  const raw = surface(model),
    pool = model.getObjectByName("XA02_Dewang")!.position;
  return { model, raw, ground: (x: number, z: number) => (fixture(x, z, pool) ? null : raw(x, z)) };
}

