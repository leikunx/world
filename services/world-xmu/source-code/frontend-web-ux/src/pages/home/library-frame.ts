// The east edge of OSM way 409154036 runs from (-790.5, -443.5) to
// (-774.2, -485.2). The arch sits 4.2 m behind the midpoint of that face.
const yaw = Math.atan2(41.7, 16.3);
const s = Math.sin(yaw);
const c = Math.cos(yaw);
const scale = 0.7;

export const libraryFrame = {
  x: -782.35 - 4.2 * s,
  z: -464.35 - 4.2 * c,
  yaw,
  scale,
  halfWidth: 16.5 * scale,
  door: 0.69,
  start: 14.7,
};

// u is along the facade and v points out towards the road, both in metres.
export function libraryPoint(u: number, v: number) {
  return { x: libraryFrame.x + u * c + v * s, z: libraryFrame.z - u * s + v * c };
}

export function libraryLocal(x: number, z: number) {
  const dx = x - libraryFrame.x;
  const dz = z - libraryFrame.z;
  return { u: dx * c - dz * s, v: dx * s + dz * c };
}

// The gate shell and a regional tile both lack the fitted forecourt.
// Keep the widest postcard's 42 m viewing distance across the road and
// along it in either direction. From the gate turn the player is already
// beyond the tower, looking diagonally at the lower flight and paving.
export function needsLibrary(x: number, z: number, pad: number) {
  const { u, v } = libraryLocal(x, z);
  const reach = 42 + pad;
  return Math.abs(u) <= reach && v >= -libraryFrame.door - pad && v <= reach;
}

export function libraryRectangle(halfWidth: number, back: number, front: number) {
  const point = (u: number, v: number): [number, number] => {
    const { x, z } = libraryPoint(u, v);
    return [x, z];
  };
  return [
    point(-halfWidth, back),
    point(halfWidth, back),
    point(halfWidth, front),
    point(-halfWidth, front),
  ];
}
