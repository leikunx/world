import { playerModel } from "@libraries/xmu-traveler/player";
import { unpackGeometry } from "@libraries/xmu-traveler/geometry-transfer";

// Decode only third-person riders. The independent campus atlas and the
// first-person view have no dependency on the GLTF loader or this decoder.
export function loadRider(bytes: ArrayBuffer, effects?: Parameters<typeof playerModel>[1]) {
  return playerModel(unpackGeometry(bytes), effects);
}
