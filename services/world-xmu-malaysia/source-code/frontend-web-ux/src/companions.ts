import * as T from "three";
import { disposeModel, type Costume } from "@libraries/xmu-multiplayer/actors";
import type { Peer } from "@libraries/xmu-multiplayer/protocol";
import { traveller } from "./traveller";
import { support } from "./landform";

export async function dress(p: Peer, material: T.Material, small: boolean): Promise<Costume> {
  const model = new T.Group();
  const body = traveller(material, small);
  const cycle =
    p.mode === "bike" ? (await import("./bicycle")).bicycle(material, small) : undefined;
  model.add(body.group);
  if (cycle) model.add(cycle.group);
  let moved = 0,
    time = 0;
  return {
    model,
    animate(peer, dt) {
      const { x, y, z, speed } = peer;
      moved += Math.abs(speed) * dt;
      time += dt;
      // Malaysia's native camera uses the opposite yaw convention. The
      // outer carrier already rotates the whole rider around the vertical.
      const yaw = -peer.yaw;
      const flying = peer.mode === "flight";
      const actor = {
        x,
        z,
        yaw,
        pitch: 0,
        speed: Math.abs(speed),
        forwardSpeed: speed,
        lateralSpeed: 0,
        ride: cycle ? ("bike" as const) : flying ? ("fly" as const) : ("walk" as const),
        steady: false,
        canShoot: !flying,
        height: y - support(x, z),
        feet: y,
        moved,
      };
      cycle?.update({ x, y: y + 1.51, z, yaw, pitch: 0 }, actor, time);
      body.update(actor, cycle);
      // Convert the terrain-aligned bike's world transform to local space.
      for (const part of model.children) {
        part.position.x -= x;
        part.position.z -= z;
        part.position.y -= y;
        part.position.applyAxisAngle(T.Object3D.DEFAULT_UP, -yaw);
        part.rotateOnWorldAxis(T.Object3D.DEFAULT_UP, -yaw);
      }
    },
    dispose: () => disposeModel(model, material),
  };
}
