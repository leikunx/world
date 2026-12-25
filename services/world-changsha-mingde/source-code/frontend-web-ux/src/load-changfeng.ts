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
    const actor = await playerModel(model, changfeng);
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
        // In the air Siming's three GLB clips own every bone. Compression
        // begins only after contact, when the jets have powered down.
        if (pose?.phase === "touchdown") landing.apply(pose.compression);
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
