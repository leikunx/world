// Measurements in metres. The frame is shared by eight courts and the
// existing collision volumes. The positive half of a court points south.
export const courtTop = 0.124;
export const rim = 12.425;
export const ringHeight = 3.05;
export const ballRadius = 0.12;
export const practice = { x: 9, z: 16 - rim };
export const westFence = { x: -18.48, length: 119, top: 3.9 };

// The moving net uses the same Sculta cords as every other basket.
// Only the lower loops respond when a ball passes through the centre.
export const netPull = { value: 0 };
export const indoorPull = { value: 0 };
