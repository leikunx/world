import { playerModel } from "@libraries/xmu-traveler/player";
import { decodeRig } from "./rig-transfer";

// Decode only third-person riders. The independent campus atlas and the
// first-person view have no dependency on the GLTF loader or this decoder.
export function loadRider(bytes: ArrayBuffer, effects?: Parameters<typeof playerModel>[1]) {
  return playerModel(decodeRig(new Uint8Array(bytes)), effects);
}
