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
    const actor = await playerModel(model, changfeng);
    return Object.assign(actor, {
      id: "changfeng" as const,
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
