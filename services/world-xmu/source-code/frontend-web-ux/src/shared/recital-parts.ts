// One MPEG-1 Layer III frame contains 1,152 samples at 48 kHz.
// Keep the first request small. Subsequent requests can use more of the
// 98 KB part budget without delaying the start of a selected performance.
export const secondsPerFrame = 1152 / 48000;
export const historyFrames = 8;
export function partFrame(index: number) {
  return index === 0 ? 0 : 200 + (index - 1) * 240;
}
export function partTime(index: number) {
  return partFrame(index) * secondsPerFrame;
}
