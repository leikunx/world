// Keep generic trees out of the open colonnade, planted court and forecourt.
export function onArtSite(x: number, z: number, r: number) {
  return (
    x > 426 - r &&
    x < 538 + r &&
    z > 335 - r &&
    z < 440 + r &&
    (x >= 466 - r ? z < 439 + r : x >= 435 - r ? z < 430 + r : z < 389 + r)
  );
}
