import { jetLanding } from "./jet-landing";
import type { AirPose } from "./flight-transition";
import { playerModel } from "@libraries/xmu-traveler/player";
import { changfeng } from "@libraries/xmu-traveler/changfeng";
import { decodeChangfeng } from "./changfeng-transfer";
import { downloads } from "./download";
import pack from "./assets/changfeng.glb?url&kit";

export async function loadChangfeng() {
  const queue = downloads();
  const payload = await queue.get(pack);
  try {
    // The Vite development URL serves the original GLB.
    const model = typeof pack === "string" ? payload : decodeChangfeng(new Uint8Array(payload));
    let pose: AirPose | undefined;
    // The jet pulse follows vertical braking without substituting a false
    // running speed into the horizontal glide animation.
    const actor = await playerModel(model, (hero, mount) => {
      const kit = changfeng(hero, mount);
      return {
        finish: kit.finish,
        update(j, t, dt) {
          kit.update(
            pose?.thrust ? { ...j, speed: Math.max(j.speed, pose.thrust * 27) } : j,
            t,
            dt,
          );
        },
      };
    });
    const landing = jetLanding(actor.root);
    const animate = actor.update.bind(actor);
    return Object.assign(actor, {
      id: "changfeng" as const,
      approach(next?: AirPose) {
        pose = next;
      },
      update(...args: Parameters<typeof animate>) {
        landing.restore();
        const action = animate(...args);
        landing.apply(pose);
        return action;
      },
      detailed: () => true,
      display() {
        /* The first visible frame already uses full geometry. */
      },
    });
  } catch (e) {
    queue.discard(pack);
    throw e;
  }
}
