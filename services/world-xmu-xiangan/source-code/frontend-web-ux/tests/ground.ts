import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fixture } from "../obstacles";
import { surface } from "../ground";
import { assemble } from "../assembly";

export async function gameGround() {
  const glb = await Bun.file(new URL("../../../models/campus.glb", import.meta.url)).arrayBuffer();
  const { scene: model } = await new GLTFLoader().parseAsync(glb, "");
  const windows = await Bun.file(
    new URL("../../../models/library-bay.glb", import.meta.url),
  ).arrayBuffer();
  await assemble(model, { windows: Buffer.from(windows).toString("base64") });
  const raw = surface(model),
    pool = model.getObjectByName("XA02_Dewang")!.position;
  return { model, raw, ground: (x: number, z: number) => (fixture(x, z, pool) ? null : raw(x, z)) };
}
