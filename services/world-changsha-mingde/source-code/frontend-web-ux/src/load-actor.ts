import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { SkinnedMesh, type Object3D } from "three";
import { playerModel } from "@libraries/xmu-traveler/player";
import { downloads } from "./download";
import egret from "./assets/egret.glb?url&kit";
import lanyu from "./assets/lanyu.glb?url&kit";
import egretLite from "./assets/egret-lite.glb?url&kit";
import lanyuLite from "./assets/lanyu-lite.glb?url&kit";

function skins(root: Object3D) {
  const result: SkinnedMesh[] = [];
  root.traverse((node) => {
    if (node instanceof SkinnedMesh) result.push(node);
  });
  return result;
}

// Both levels come from the same World rig. Replace just the vertex buffers.
// The animation mixer, IK, pose, camera and even the current footfall stay live.
async function refine(root: Object3D, bytes: ArrayBuffer) {
  const source = skins((await new GLTFLoader().parseAsync(bytes, "")).scene);
  const target = skins(root);
  if (
    !source.length ||
    source.length !== target.length ||
    source.some((mesh, i) => mesh.name !== target[i]!.name)
  )
    throw Error("装束模型不匹配");
  source.forEach((mesh, i) => {
    const current = target[i]!;
    current.geometry.dispose();
    current.geometry = mesh.geometry;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) material.dispose();
    mesh.skeleton.dispose();
  });
}

export async function loadActor(suit: "egret" | "lanyu") {
  const lite = suit === "egret" ? egretLite : lanyuLite;
  const full = suit === "egret" ? egret : lanyu;
  const queue = downloads();
  let detailed = false;
  const actor = await queue
    .get(lite)
    .then(playerModel)
    .catch(async () => {
      const original = await playerModel(await queue.get(full));
      detailed = true;
      return original;
    });
  return Object.assign(actor, {
    id: suit,
    detailed: () => detailed,
    display(visible: boolean, refresh: () => void) {
      if (detailed) return;
      if (!visible) return queue.clearDetail(full);
      queue.detail(full, async (bytes) => {
        await refine(actor.root, bytes);
        detailed = true;
        refresh();
      });
    },
  });
}
