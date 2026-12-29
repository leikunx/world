import * as T from "three";
import { Mesh, Object3D, InstancedMesh, Color } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import files from "virtual:changsha-models";
import type { Piece } from "./workshop";
import { fixtureDresser } from "@libraries/city-runtime/fixtures";
import { resources } from "@libraries/city-runtime/resources";

type Asset = Exclude<keyof typeof files, "streets" | "west" | `blocks_${number}`>;
const cache = new Map<Asset, Promise<T.Group>>();
const loader = new GLTFLoader();
export function asset(name: Asset, background = false) {
  // Promotion goes through read() even for an existing background job.
  const bytes = resources.read(files[name], background);
  let pending = cache.get(name);
  if (!pending) {
    pending = bytes.then((buffer) => loader.parseAsync(buffer, "")).then((gltf) => gltf.scene);
    cache.set(name, pending);
    pending.catch(() => cache.delete(name));
  } else void bytes.catch(() => {});
  return pending;
}
const material = new T.MeshLambertMaterial();
export async function carver() {
  const kit = await asset("pavilion");
  return fixtureDresser<Piece>({ Mesh, Object3D, InstancedMesh, Color }, kit, () => material);
}
