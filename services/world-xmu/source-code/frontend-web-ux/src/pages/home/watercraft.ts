import type { Paddle } from "@libraries/xmu-multiplayer/protocol";
import type { PaddleRig } from "./paddling";
import type { Group } from "three";

type Mount = (hero: Group) => PaddleRig;
const mounts = new Map<Paddle, Mount>();
const loads = new Map<Paddle, Promise<Mount>>();

// The passport, the local player and nearby visitors can all ask for the
// same craft in one frame. Share its meshes, never a rider's skeleton.
export function preparedPaddle(id: Paddle) {
  return mounts.get(id);
}

export function preparePaddle(id: Paddle) {
  const pending = loads.get(id);
  if (pending) return pending;
  const job = import("./paddling")
    .then(({ loadPaddle }) => loadPaddle(id))
    .then((mount) => {
      mounts.set(id, mount);
      return mount;
    })
    .catch((error) => {
      loads.delete(id);
      throw error;
    });
  loads.set(id, job);
  return job;
}
